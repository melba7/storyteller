// look-sim: the hands and eyes of look.sh on one booted simulator. It opens links, folds and turns
// the phone, waits until the screen stands still, and takes pictures.
//
// simctl can do most of this, but it starts anew for every step: about half a second for a link and
// a whole second for a picture. This program stays connected. It reads the simulator's screens
// straight from their memory (as Device Hub draws them), so it sees within a few milliseconds
// whether anything still moves, and a picture costs nothing but its file.
//
//   clang -fobjc-arc -framework Foundation -framework IOSurface -framework CoreGraphics \
//     -framework ImageIO -o look-sim look-sim.m
//   look-sim UDID
//
// It reads one JSON object per line and answers each with one:
//   {"open": URL, "hinge": 180, "turn": "portrait", "look": "dark", "screen": "2007x2853", "pid": 123,
//    "first": 1500, "quiet": 300, "limit": 8000, "png": FILE, "jpg": FILE, "scale": 0.5, "prove": 0}
// Everything is optional. It does what is asked in this order: look, turn, fold, link, wait until
// the screen has changed (at most `first` ms) and has then stood still for `quiet` ms (at most
// `limit` ms in all), take the picture. The app with this `pid` must have been at rest for as long
// too: a page that is still being made shows nothing new, but keeps the processor busy. `prove`
// looks again so many ms later and tells how much has changed since, which is how the waiting
// itself is checked. A line {"flush": true} answers when every picture is written.
#import <CoreGraphics/CoreGraphics.h>
#import <IOSurface/IOSurfaceObjC.h>
#import <ImageIO/ImageIO.h>
#import <libproc.h>

// The fold and the messages to the simulator are duo-hinge's. Its own `main` is not needed here.
#define main duo_hinge_main
#include "duo-hinge.m"
#undef main

// Every twelfth pixel in both directions is enough to see whether anything moves.
#define STEP 12

// An app that uses less than this part of one processor core is at rest.
#define RESTING 0.12
// Threads below this priority do not work for the screen. macOS gives 20 to what an app calls
// "utility", such as the look for ads after a start, and 31 or more to everything one waits for.
#define FOR_THE_SCREEN 25

static double nowMs(void) { return clock_gettime_nsec_np(CLOCK_UPTIME_RAW) / 1e6; }

// The processor time that the app's threads have used for the screen since the last call, in ms.
static double workSince(int pid) {
    static struct { uint64_t thread; double ms; } known[512], found[512];
    static int count = 0;
    uint64_t threads[512];
    int bytes = pid > 0 ? proc_pidinfo(pid, PROC_PIDLISTTHREADS, 0, threads, sizeof threads) : 0, n = 0;
    double work = 0;
    for (int i = 0; i < bytes / (int)sizeof(uint64_t); i++) {
        struct proc_threadinfo info;
        if (proc_pidinfo(pid, PROC_PIDTHREADINFO, threads[i], &info, sizeof info) != sizeof info) continue;
        double ms = (info.pth_user_time + info.pth_system_time) / 1e6, before = 0;
        for (int k = 0; k < count; k++)
            if (known[k].thread == threads[i]) before = known[k].ms;
        if (info.pth_curpri >= FOR_THE_SCREEN && count > 0) work += ms - before;
        found[n].thread = threads[i];
        found[n++].ms = ms;
    }
    memcpy(known, found, sizeof found);
    count = n;
    return work;
}

// --- The phone's sensors --------------------------------------------------------------------

static xpc_connection_t sensors = nil;

// Sends one reading over a connection that stays open. duo-hinge has to wait a second after every
// one, because the simulator forgets a reading whose sender leaves at once.
static NSString *sendReading(id device, NSData *data) {
    if (!sensors) {
        NSError *err = nil;
        mach_port_t port = ((mach_port_t (*)(id, SEL, NSString *, NSError **))objc_msgSend)(
            device, NSSelectorFromString(@"lookup:error:"), @SERVICE, &err);
        if (port == MACH_PORT_NULL) return [NSString stringWithFormat:@"no fold: %@", err];
        sensors = xpc_connection_create_from_endpoint(xpc_endpoint_create_mach_port_4sim(port));
        xpc_connection_enable_sim2host_4sim(sensors);
        xpc_connection_set_event_handler(sensors, ^(xpc_object_t e) { (void)e; });
        xpc_connection_resume(sensors);
    }
    xpc_object_t payload = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_uint64(payload, "usagePage", 0xFF61);
    xpc_dictionary_set_uint64(payload, "usage", 91);
    xpc_dictionary_set_uint64(payload, "version", 0);
    xpc_dictionary_set_data(payload, "data", data.bytes, data.length);
    xpc_object_t msg = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_string(msg, "messageType", "IndigoVendorDefinedEvent");
    xpc_dictionary_set_string(msg, "featureIdentifier", SERVICE);
    xpc_dictionary_set_value(msg, "payload", payload);
    xpc_connection_send_message(sensors, msg);
    xpc_object_t barrier = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_bool(barrier, "isBarrier", true);
    xpc_object_t reply = xpc_connection_send_message_with_reply_sync(sensors, barrier);
    if (xpc_get_type(reply) != XPC_TYPE_ERROR) return nil;
    sensors = nil;
    return @"the simulator did not take the fold";
}

// Turns the phone dark or light, as `simctl ui appearance` does.
static NSString *setLook(id device, BOOL dark) {
    NSError *err = nil;
    SEL set = NSSelectorFromString(@"setUIInterfaceStyle:error:");
    if (![device respondsToSelector:set]) return @"this simulator cannot be turned dark or light";
    BOOL ok = ((BOOL (*)(id, SEL, long, NSError **))objc_msgSend)(device, set, dark ? 2 : 1, &err);
    return ok ? nil : [NSString stringWithFormat:@"the look did not change: %@", err.localizedDescription];
}

// --- The screens ----------------------------------------------------------------------------

static id ask(id thing, NSString *name) {
    SEL s = NSSelectorFromString(name);
    if (![thing respondsToSelector:s]) return nil;
    @try { return ((id (*)(id, SEL))objc_msgSend)(thing, s); } @catch (id e) { return nil; }
}

// The screen with this size in pixels ("1398x2034") or this name ("resizable").
static id findScreen(id device, NSString *wanted) {
    for (id port in ask(ask(device, @"io"), @"ioPorts")) {
        id screen = ask(port, @"descriptor"), properties = ask(screen, @"screenProperties");
        if (!properties) continue;
        CGSize size = ((CGSize (*)(id, SEL))objc_msgSend)(properties, NSSelectorFromString(@"pixelSize"));
        NSString *pixels = [NSString stringWithFormat:@"%.0fx%.0f", size.width, size.height];
        if ([pixels isEqualToString:wanted] || [[ask(properties, @"deviceName") description] isEqualToString:wanted]) return screen;
    }
    return nil;
}

// What is on the screen now, with black corners where the glass ends.
static IOSurface *surfaceOf(id screen) {
    return ask(screen, @"maskedFramebufferSurface") ?: ask(screen, @"framebufferSurface");
}

// The way iOS holds its picture on this screen: 1 upright, 2 upside down, 3 and 4 on a side.
static unsigned orientationOf(id screen) {
    id properties = ask(screen, @"screenProperties");
    SEL s = NSSelectorFromString(@"uiOrientation");
    if (![properties respondsToSelector:s]) return 1;
    return ((unsigned (*)(id, SEL))objc_msgSend)(properties, s);
}

typedef struct { uint32_t *points; size_t count; } Sample;

static Sample sampleOf(IOSurface *surface) {
    Sample sample = {NULL, 0};
    if (!surface) return sample;
    [surface lockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    size_t w = surface.width, h = surface.height, row = surface.bytesPerRow;
    const uint8_t *base = surface.baseAddress;
    sample.points = malloc((w / STEP + 1) * (h / STEP + 1) * 4);
    for (size_t y = STEP / 2; y < h; y += STEP)
        for (size_t x = STEP / 2; x < w; x += STEP)
            sample.points[sample.count++] = *(const uint32_t *)(base + y * row + x * 4);
    [surface unlockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    return sample;
}

// The part of the screen, from 0 to 1, that differs between two looks at it.
static double moved(Sample a, Sample b) {
    if (a.count != b.count || a.count == 0) return 1;
    size_t n = 0;
    for (size_t i = 0; i < a.count; i++) {
        if (a.points[i] == b.points[i]) continue;
        for (int shift = 0; shift < 24; shift += 8) {
            int d = (int)((a.points[i] >> shift) & 255) - (int)((b.points[i] >> shift) & 255);
            if (d > 8 || d < -8) { n++; break; }
        }
    }
    return (double)n / a.count;
}

// How many different colours a look holds, to tell an empty page from a full one.
static size_t coloursIn(Sample sample) {
    NSMutableSet *seen = [NSMutableSet set];
    for (size_t i = 0; i < sample.count; i += 3) [seen addObject:@(sample.points[i] & 0xf0f0f0)];
    return seen.count;
}

// --- Pictures --------------------------------------------------------------------------------

static dispatch_group_t writing;
static dispatch_semaphore_t room;  // so that a few pictures wait in memory at most

static BOOL save(CGContextRef context, NSString *file, CFStringRef type, double quality) {
    CGImageRef image = CGBitmapContextCreateImage(context);
    CGImageDestinationRef to = CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:file], type, 1, NULL);
    if (!to) { CGImageRelease(image); return NO; }
    CGImageDestinationAddImage(to, image, (__bridge CFDictionaryRef)@{ (__bridge id)kCGImageDestinationLossyCompressionQuality : @(quality) });
    BOOL ok = CGImageDestinationFinalize(to);
    CFRelease(to);
    CGImageRelease(image);
    return ok;
}

// Draws the screen's picture the way it is held, at `scale` of its size.
static CGContextRef drawing(CGImageRef image, unsigned orientation, double scale) {
    size_t w = CGImageGetWidth(image), h = CGImageGetHeight(image);
    BOOL side = orientation == 3 || orientation == 4;
    size_t outW = lround((side ? h : w) * scale), outH = lround((side ? w : h) * scale);
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGContextRef context = CGBitmapContextCreate(NULL, outW, outH, 8, 0, space, kCGImageAlphaNoneSkipFirst | kCGBitmapByteOrder32Little);
    CGColorSpaceRelease(space);
    CGContextSetInterpolationQuality(context, scale < 1 ? kCGInterpolationHigh : kCGInterpolationNone);
    CGContextTranslateCTM(context, outW / 2.0, outH / 2.0);
    if (orientation == 2) CGContextRotateCTM(context, M_PI);
    if (orientation == 3) CGContextRotateCTM(context, -M_PI_2);
    if (orientation == 4) CGContextRotateCTM(context, M_PI_2);
    CGContextDrawImage(context, CGRectMake(-(w * scale) / 2, -(h * scale) / 2, w * scale, h * scale), image);
    return context;
}

static NSString *takePicture(IOSurface *surface, unsigned orientation, NSString *png, NSString *jpg, double scale) {
    if (!surface) return @"no screen to take a picture of";
    dispatch_semaphore_wait(room, DISPATCH_TIME_FOREVER);
    size_t w = surface.width, h = surface.height, row = surface.bytesPerRow;
    [surface lockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    NSData *pixels = [NSData dataWithBytes:surface.baseAddress length:row * h];
    [surface unlockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    dispatch_group_async(writing, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)pixels);
        CGImageRef image = CGImageCreate(w, h, 8, 32, row, space, kCGImageAlphaNoneSkipFirst | kCGBitmapByteOrder32Little, provider, NULL, false, kCGRenderingIntentDefault);
        if (jpg) {
            CGContextRef small = drawing(image, orientation, scale);
            if (!save(small, jpg, CFSTR("public.jpeg"), 0.82)) fprintf(stderr, "could not write %s\n", jpg.UTF8String);
            CGContextRelease(small);
        }
        if (png) {
            CGContextRef full = drawing(image, orientation, 1);
            if (!save(full, png, CFSTR("public.png"), 1)) fprintf(stderr, "could not write %s\n", png.UTF8String);
            CGContextRelease(full);
        }
        CGImageRelease(image);
        CGDataProviderRelease(provider);
        CGColorSpaceRelease(space);
        dispatch_semaphore_signal(room);
    });
    return nil;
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
    double from = nowMs(), first = number(order, @"first", 1500), quiet = number(order, @"quiet", 300), limit = number(order, @"limit", 8000);
    int pid = number(order, @"pid", 0);
    // Less than this part of the screen may move in a page that stands still: a caret, a clock.
    double still = number(order, @"tolerance", 0.0004);
    Sample last = sampleOf(surfaceOf(screen));

    if (order[@"look"]) problem = setLook(device, [order[@"look"] isEqual:@"dark"]);
    if (!problem && order[@"turn"]) problem = sendReading(device, orientationPayload(order[@"turn"]));
    if (!problem && order[@"hinge"]) problem = sendReading(device, hingePayload([order[@"hinge"] doubleValue]));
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
    workSince(pid);
    uint32_t seed = 0;
    BOOL ended = NO;
    int looks = 0;
    while (YES) {
        @autoreleasepool {
            IOSurface *surface = surfaceOf(screen);
            double t = nowMs();
            if (surface && surface.seed != seed) {
                seed = surface.seed;
                Sample now = sampleOf(surface);
                looks++;
                if (moved(last, now) > still) {
                    if (!changedAt) changedAt = t;
                    movedAt = t;
                    free(last.points);
                    last = now;
                } else free(now.points);
            }
            if (t - askedAt >= 50) {
                double done = workSince(pid);
                if (done > (t - askedAt) * RESTING) busyAt = t;
                work += done;
                askedAt = t;
            }
            // iOS shows a black screen until the app has drawn itself for it. No page is that empty.
            double since = t - fmax(movedAt, busyAt);
            if (since >= (changedAt ? quiet : first) && coloursIn(last) > 2) { ended = YES; break; }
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
    answer[@"colours"] = @(coloursIn(last));
    unsigned orientation = orientationOf(screen);
    answer[@"orientation"] = @(orientation);
    if (order[@"png"] || order[@"jpg"]) {
        problem = takePicture(surfaceOf(screen), orientation, order[@"png"], order[@"jpg"], number(order, @"scale", 0.5));
        if (problem) answer[@"error"] = problem;
    }
    answer[@"ms"] = @(lround(nowMs() - from));
    double prove = number(order, @"prove", 0);
    if (prove > 0) {
        Sample then = sampleOf(surfaceOf(screen));
        usleep(prove * 1000);
        Sample later = sampleOf(surfaceOf(screen));
        answer[@"late"] = @(round(moved(then, later) * 10000) / 10000);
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
