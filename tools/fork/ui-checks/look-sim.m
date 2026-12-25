// look-sim: the hands and eyes of look.sh on one booted simulator. It opens links, folds and turns
// the phone, waits until the screen stands still, and takes pictures.
//
// simctl can do most of this, but it starts anew for every step: about half a second for a link and
// a whole second for a picture. This program stays connected, sees within a few milliseconds whether
// anything still moves, and a picture costs nothing but its file.
//
//   clang -fobjc-arc -framework Foundation -framework IOSurface -framework CoreGraphics \
//     -framework ImageIO -o look-sim look-sim.m
//   look-sim UDID
//
// It reads one JSON object per line and answers each with one:
//   {"look": "dark", "turn": "portrait", "hinge": 180, "finger": {…}, "open": URL,
//    "screen": "2007x2853", "part": [0, 1], "pid": 123, "first": 1500, "quiet": 300, "limit": 8000,
//    "least": 400, "changes": true, "sharp": true, "start": true, "png": FILE, "jpg": FILE,
//    "scale": 0.5, "prove": 0}
// Everything is optional. It does what the first line asks for, in that order (look-hands.m), waits
// until the screen has changed (at most `first` ms) and has then stood still for `quiet` ms (at most
// `limit` ms in all), and takes the picture (look-eyes.m). `part` is the part of the screen's width
// that counts, for an app that has only one half of it.
//
// A screen that stands still is not always done, least of all on a busy Mac. So the app with this
// `pid` must have been at rest for as long too: a page that is still being made shows nothing new, but
// keeps the processor busy. When nothing changes at all, the app must at least have heard of the link
// or the new look, and with `changes` (the phone was turned, or folded to its other screen) the wait
// goes on.
// iOS itself can stop for a moment in the middle of a move, with the app at rest: when less than
// `least` ms lie between the first change and the last, the screen must stand still for `first` ms.
// With `sharp` the wait goes on while iOS blurs the page on one side of the hinge, after a fold.
// With `start` the app is only just starting: its start picture may stand still for seconds, so the
// screen must have changed after the app's own JavaScript began. `prove` looks again so many ms later
// and tells how many points have changed since, which is how the waiting itself is checked.
//
// A line {"flush": true} answers when every picture is written.
#import <CoreGraphics/CoreGraphics.h>
#import <IOSurface/IOSurfaceObjC.h>
#import <ImageIO/ImageIO.h>
#import <libproc.h>

#include "look-hands.m"
#include "look-eyes.m"

// The outer screen, which only an iPhone Duo has.
#define FOLDED @"1398x2034"
// An app that uses less than this part of one processor core is at rest.
#define RESTING 0.12
// An app that has used this much of a processor for its JavaScript, in ms, has begun to run it, and
// one that has used this much since a link was opened, or the look changed, has heard of it.
#define BEGUN 50
#define HEARD 2
// Threads below this priority do not work for the screen. macOS gives 20 to what an app calls
// "utility", such as the look for ads after a start, and 31 or more to everything one waits for.
#define FOR_THE_SCREEN 25

static double nowMs(void) { return clock_gettime_nsec_np(CLOCK_UPTIME_RAW) / 1e6; }

// The processes that draw the app's page: the app, and WebKit's for the text of a book, which the
// simulator starts beside it.
static int familyOf(int app, int *pids, int room) {
    struct proc_bsdinfo own;
    int beside[1024], count = 0;
    if (app <= 0 || proc_pidinfo(app, PROC_PIDTBSDINFO, 0, &own, sizeof own) != sizeof own) return 0;
    pids[count++] = app;
    int many = proc_listpids(PROC_PPID_ONLY, own.pbi_ppid, beside, sizeof beside) / (int)sizeof(int);
    for (int i = 0; i < many && count < room; i++) {
        char name[64] = "";
        proc_name(beside[i], name, sizeof name);
        if (!strcmp(name, "com.apple.WebKit.WebContent")) pids[count++] = beside[i];
    }
    return count;
}

// The processor time that these processes have used for the screen since the last call, in ms.
// `script` becomes all the time of the thread that runs the app's JavaScript. macOS names a thread by
// its address, and two processes have theirs in the same places.
static double workSince(int app, double *script) {
    static struct { int pid; uint64_t thread; double ms; } known[1024], found[1024];
    static int count = 0;
    int pids[16], family = familyOf(app, pids, 16), n = 0;
    double work = 0;
    *script = 0;
    for (int p = 0; p < family; p++) {
        uint64_t threads[512];
        int bytes = proc_pidinfo(pids[p], PROC_PIDLISTTHREADS, 0, threads, sizeof threads);
        for (int i = 0; i < bytes / (int)sizeof(uint64_t) && n < 1024; i++) {
            struct proc_threadinfo info;
            if (proc_pidinfo(pids[p], PROC_PIDTHREADINFO, threads[i], &info, sizeof info) != sizeof info) continue;
            double ms = (info.pth_user_time + info.pth_system_time) / 1e6, before = 0;
            for (int k = 0; k < count; k++)
                if (known[k].pid == pids[p] && known[k].thread == threads[i]) before = known[k].ms;
            if (info.pth_curpri >= FOR_THE_SCREEN && count > 0) work += fmax(0, ms - before);
            if (strstr(info.pth_name, "react.runtime.JavaScript")) *script += ms;
            found[n].pid = pids[p];
            found[n].thread = threads[i];
            found[n++].ms = ms;
        }
    }
    memcpy(known, found, sizeof found);
    count = n;
    return work;
}

// --- One step ----------------------------------------------------------------------------------

static double number(NSDictionary *order, NSString *key, double otherwise) {
    return [order[key] isKindOfClass:NSNumber.class] ? [order[key] doubleValue] : otherwise;
}

static NSDictionary *step(id device, NSDictionary *order) {
    NSMutableDictionary *answer = [NSMutableDictionary dictionary];
    NSString *wanted = order[@"screen"], *problem = nil;
    id screen = wanted ? findScreen(device, wanted) : nil;
    if (wanted && !screen) return @{ @"error" : [NSString stringWithFormat:@"no screen %@", wanted] };
    double from = nowMs(), first = number(order, @"first", 1500), quiet = number(order, @"quiet", 300);
    double limit = number(order, @"limit", 8000), least = number(order, @"least", 0);
    int pid = number(order, @"pid", 0);
    NSArray<NSNumber *> *share = order[@"part"];
    Part part = share ? (Part){share[0].doubleValue, share[1].doubleValue} : ALL;
    Sample (^look)(void) = ^{
        IOSurface *surface = surfaceOf(screen);
        return sampleOf(surface, pixelsOf(surface, orientationOf(screen), part));
    };
    Sample last = look();
    BOOL sharp = [order[@"sharp"] boolValue];
    Edges edges = sharp ? edgesIn(surfaceOf(screen)) : (Edges){{0, 0}};
    double script = 0;
    workSince(pid, &script);
    double unheard = script;

    if (order[@"look"]) problem = setLook(device, [order[@"look"] isEqual:@"dark"]);
    if (!problem && order[@"turn"])
        problem = findScreen(device, FOLDED) ? sendReading(device, orientationPayload(order[@"turn"])) : turnPhone(device, order[@"turn"]);
    if (!problem && order[@"hinge"]) problem = sendReading(device, hingePayload([order[@"hinge"] doubleValue]));
    if (!problem && order[@"finger"]) problem = moveFinger(device, order[@"finger"]);
    if (!problem && order[@"open"]) {
        NSError *err = nil;
        BOOL ok = ((BOOL (*)(id, SEL, id, NSError **))objc_msgSend)(device, NSSelectorFromString(@"openURL:error:"), [NSURL URLWithString:order[@"open"]], &err);
        if (!ok) problem = [NSString stringWithFormat:@"the link did not open: %@", err.localizedDescription];
    }
    double acted = nowMs();
    answer[@"acted"] = @(lround(acted - from));
    if (problem) { free(last.points); answer[@"error"] = problem; return answer; }
    if (!screen) { free(last.points); return answer; }

    double changedAt = 0, movedAt = acted, end = from + limit;
    double busyAt = acted, askedAt = acted, work = 0;
    workSince(pid, &script);
    // When an app that is starting began to run its own JavaScript: never, so far.
    double beganAt = order[@"start"] && script < BEGUN ? INFINITY : 0;
    BOOL changes = [order[@"changes"] boolValue];
    uint32_t seed = 0;
    BOOL ended = NO;
    int looks = 0;
    while (YES) {
        @autoreleasepool {
            IOSurface *surface = surfaceOf(screen);
            double t = nowMs();
            if (surface && surface.seed != seed) {
                seed = surface.seed;
                Sample now = look();
                looks++;
                if (moved(last, now) > STILL) {
                    if (!changedAt) changedAt = t;
                    movedAt = t;
                    free(last.points);
                    last = now;
                } else free(now.points);
            }
            if (t - askedAt >= 50) {
                double done = workSince(pid, &script);
                if (done > (t - askedAt) * RESTING) busyAt = t;
                if (script >= BEGUN) beganAt = fmin(beganAt, t);
                work += done;
                askedAt = t;
            }
            double since = t - fmax(movedAt, busyAt), need = changedAt ? quiet : first;
            if (movedAt - changedAt < least) need = first;
            BOOL unknown = (order[@"open"] || order[@"look"]) && pid && script - unheard < HEARD;
            if (!changedAt && (changes || unknown)) need = limit;
            // iOS shows a black screen until the app has drawn itself for it. No page is that empty.
            BOOL rests = since >= need && movedAt >= beganAt && coloursIn(last) > 2;
            if (rests && !(sharp && blurred(edges, edgesIn(surface)))) { ended = YES; break; }
            if (t >= end) break;
        }
        usleep(8000);
    }
    answer[@"first"] = changedAt ? @(lround(changedAt - from)) : [NSNull null];
    answer[@"moved"] = @(lround(movedAt - from));
    answer[@"still"] = @(ended);
    answer[@"looks"] = @(looks);
    answer[@"busy"] = @(lround(busyAt - from));
    answer[@"work"] = @(lround(work));
    answer[@"script"] = @(lround(script));
    answer[@"colours"] = @(coloursIn(last));
    unsigned orientation = orientationOf(screen);
    answer[@"orientation"] = @(orientation);
    IOSurface *surface = surfaceOf(screen);
    // Between two apps side by side there is a black gap, just in the middle.
    if (order[@"finger"]) answer[@"gap"] = @(blackIn(surface, pixelsOf(surface, orientation, (Part){0.495, 0.505})));
    if (order[@"png"] || order[@"jpg"]) {
        problem = takePicture(surface, pixelsOf(surface, orientation, part), orientation, order[@"png"], order[@"jpg"], number(order, @"scale", 0.5));
        if (problem) answer[@"error"] = problem;
    }
    answer[@"ms"] = @(lround(nowMs() - from));
    double prove = number(order, @"prove", 0);
    if (prove > 0) {
        Sample then = look();
        usleep(prove * 1000);
        Sample later = look();
        answer[@"late"] = @(moved(then, later));
        free(then.points);
        free(later.points);
    }
    free(last.points);
    return answer;
}

int main(int argc, const char **argv) {
    @autoreleasepool {
        if (argc != 2) { fprintf(stderr, "usage: look-sim UDID\n"); return 2; }
        id device = findDevice(@(argv[1]));
        writing = dispatch_group_create();
        room = dispatch_semaphore_create(6);
        char *line = NULL;
        size_t space = 0;
        while (getline(&line, &space, stdin) > 0) {
            @autoreleasepool {
                NSDictionary *order = [NSJSONSerialization JSONObjectWithData:[NSData dataWithBytes:line length:strlen(line)] options:0 error:NULL];
                NSDictionary *answer = @{ @"error" : @"that is not a JSON object" };
                if ([order isKindOfClass:NSDictionary.class]) {
                    if (order[@"flush"]) dispatch_group_wait(writing, DISPATCH_TIME_FOREVER);
                    answer = step(device, order);
                }
                NSData *text = [NSJSONSerialization dataWithJSONObject:answer options:0 error:NULL];
                fwrite(text.bytes, 1, text.length, stdout);
                fputc('\n', stdout);
                fflush(stdout);
            }
        }
        dispatch_group_wait(writing, DISPATCH_TIME_FOREVER);
    }
    return 0;
}
