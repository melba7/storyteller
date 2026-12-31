// duo-touch: a finger for the iPhone Duo simulator. It taps, presses, swipes and types on a booted
// simulator from the Mac, also on the open Duo, half folded or on its side, where Maestro and
// XCTest cannot touch (they take the closed screen's size).
//
// It talks to dtuhidd inside the simulator, as duo-hinge.m and Xcode's Device Hub do:
//   host --XPC--> mach service com.apple.coredevice.feature.remote.hid.digitizer
//   --> IndigoDigitizerEvent (touches) and IndigoKeyboardButtonEvent (keys) --> backboardd.
// The messages are the ones idb's FBSimulatorDTUHIDTransport, sim-use and devicehubctl send (all
// MIT). The older way (SimulatorKit's IndigoHIDMessageForMouseNSEvent) reaches neither screen of a
// Duo with iOS 27.2. These are private calls and may need an update with a later Xcode.
//
// Usage: duo-touch -d UDID [--screen inner|outer] [--turned rot0|rot90|rot180|rot270] STEP...
//   tap X Y                      a short touch
//   double X Y                   two short touches
//   press X Y SECONDS            a touch that stays
//   swipe X1 Y1 X2 Y2 SECONDS    a finger that moves and lets go while it moves (lists glide on)
//   drag X1 Y1 X2 Y2 SECONDS     the same, but it rests before it lets go (nothing glides)
//   carry X1 Y1 X2 Y2 SECONDS REST  a finger that rests until the thing comes up, takes it along,
//                                and rests with it so long before it lets go
//   two X Y X1 Y1 X2 Y2 SECONDS  a finger that rests at X Y, and after a second another one that swipes
//   type TEXT                    the keys of a US keyboard, for the text field that has the cursor
//   key return|delete|tab|escape|space|left|right|up|down
//   wait SECONDS
//   screen                       only prints the screen that is on: "inner 951 669 rot90 display 3"
// X and Y are points of the screen as it is seen in that position: 951 x 669 on the open Duo,
// 669 x 951 on the open Duo turned upright, 466 x 678 closed. Which screen is on and how it is
// turned is asked of the simulator (xcrun devicectl) unless --screen and --turned say it. Several
// steps in one call go over one connection, which a double tap or a menu that fades needs. Each
// step prints the time it began.
//
// Build: clang -fobjc-arc -framework Foundation -o duo-touch duo-touch.m

#import <Foundation/Foundation.h>
#import <xpc/xpc.h>
#import <dlfcn.h>
#import <objc/message.h>
#import <sys/time.h>

#define SERVICE "com.apple.coredevice.feature.remote.hid.digitizer"

// Private libxpc calls that CoreDevice uses to talk to a simulator's services.
extern xpc_endpoint_t xpc_endpoint_create_mach_port_4sim(mach_port_t port, uint64_t a, uint64_t b);
extern void xpc_connection_enable_sim2host_4sim(xpc_connection_t connection);

// A screen: dtuhidd's number for its touchscreen, its size in points as it is built (upright),
// and how many quarter turns the picture on it is turned (rot0, rot90, rot180, rot270).
typedef struct { uint64_t target; double w, h; int turns; } Screen;

static double now(void) { struct timeval t; gettimeofday(&t, NULL); return t.tv_sec + t.tv_usec / 1e6; }
static void rest(double seconds) { if (seconds > 0) usleep((useconds_t)(seconds * 1e6)); }
static void stop(NSString *why) { fprintf(stderr, "%s\n", why.UTF8String); exit(2); }

// A point of the screen as it is seen, as fractions of the panel as it is built.
static void toPanel(Screen s, double x, double y, double *px, double *py) {
    switch (s.turns) {
        case 1: *px = y / s.w; *py = 1 - x / s.h; break;
        case 2: *px = 1 - x / s.w; *py = 1 - y / s.h; break;
        case 3: *px = 1 - y / s.w; *py = x / s.h; break;
        default: *px = x / s.w; *py = y / s.h; break;
    }
    *px = fmin(fmax(*px, 0), 1);
    *py = fmin(fmax(*py, 0), 1);
}

// What the simulator says about its screens: which one is on, its size and how it is turned.
// Without --screen it is the one that is on (the inner one when both are).
static BOOL askScreen(NSString *udid, NSString *which, Screen *s) {
    NSString *file = [NSTemporaryDirectory() stringByAppendingPathComponent:
        [NSString stringWithFormat:@"duo-touch-%d.json", getpid()]];
    NSTask *task = [NSTask new];
    task.executableURL = [NSURL fileURLWithPath:@"/usr/bin/xcrun"];
    task.arguments = @[ @"devicectl", @"device", @"info", @"displays", @"--device", udid, @"--json-output", file ];
    task.standardOutput = NSFileHandle.fileHandleWithNullDevice;
    task.standardError = NSFileHandle.fileHandleWithNullDevice;
    if (![task launchAndReturnError:nil]) return NO;
    [task waitUntilExit];
    NSData *data = [NSData dataWithContentsOfFile:file];
    [NSFileManager.defaultManager removeItemAtPath:file error:nil];
    id all = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    NSArray *displays = [all isKindOfClass:NSDictionary.class] ? all[@"result"][@"displays"] : nil;
    if (![displays isKindOfClass:NSArray.class]) return NO;
    NSDictionary *found = nil;
    for (NSDictionary *d in displays) {
        NSInteger number = [d[@"displayId"] integerValue];
        if (number != 1 && number != 3) continue;
        BOOL wanted = which ? [which isEqual:(number == 3 ? @"inner" : @"outer")] : [d[@"active"] boolValue];
        if (wanted && (!found || number == 3)) found = d;
    }
    NSArray *size = found[@"nativeSize"];
    double scale = [found[@"pointScale"] doubleValue];
    NSString *turn = found[@"currentOrientation"];
    if (!found || size.count != 2 || scale <= 0 || ![turn hasPrefix:@"rot"]) return NO;
    s->target = [found[@"displayId"] unsignedLongLongValue];
    s->w = [size[0] doubleValue] / scale;
    s->h = [size[1] doubleValue] / scale;
    s->turns = ([[turn substringFromIndex:3] intValue] / 90) % 4;
    return YES;
}

static id findDevice(NSString *udid) {
    NSString *developerDir = NSProcessInfo.processInfo.environment[@"DEVELOPER_DIR"]
        ?: @"/Applications/Xcode.app/Contents/Developer";
    if (!dlopen("/Library/Developer/PrivateFrameworks/CoreSimulator.framework/CoreSimulator", RTLD_NOW))
        stop([NSString stringWithFormat:@"CoreSimulator would not load: %s", dlerror()]);
    NSError *err = nil;
    id ctx = ((id (*)(id, SEL, id, NSError **))objc_msgSend)(NSClassFromString(@"SimServiceContext"),
        NSSelectorFromString(@"sharedServiceContextForDeveloperDir:error:"), developerDir, &err);
    id set = ((id (*)(id, SEL, NSError **))objc_msgSend)(ctx, NSSelectorFromString(@"defaultDeviceSetWithError:"), &err);
    if (!set) stop([NSString stringWithFormat:@"No simulators: %@", err]);
    for (id dev in [set valueForKey:@"devices"]) {
        if ([[[dev valueForKey:@"UDID"] UUIDString] caseInsensitiveCompare:udid] != NSOrderedSame) continue;
        if ([[dev valueForKey:@"state"] unsignedLongLongValue] != 3) stop(@"The simulator is not running.");
        return dev;
    }
    stop([NSString stringWithFormat:@"There is no simulator %@.", udid]);
    return nil;
}

static xpc_object_t message(const char *type, xpc_object_t payload, bool barrier) {
    xpc_object_t m = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_string(m, "messageType", type);
    xpc_dictionary_set_bool(m, "isBarrier", barrier);
    xpc_dictionary_set_string(m, "featureIdentifier", SERVICE);
    xpc_dictionary_set_value(m, "payload", payload);
    return m;
}

// Sends a message and waits until it has left this program, so the rests between two are true.
static void post(xpc_connection_t c, xpc_object_t m) {
    xpc_connection_send_message(c, m);
    dispatch_semaphore_t sent = dispatch_semaphore_create(0);
    xpc_connection_send_barrier(c, ^{ dispatch_semaphore_signal(sent); });
    dispatch_semaphore_wait(sent, dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC));
}

static xpc_object_t keyPayload(uint64_t usage, uint64_t state) {
    xpc_object_t p = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_uint64(p, "usageCode", usage);
    xpc_dictionary_set_uint64(p, "state", state);
    return p;
}

// A key that is no key, as a barrier: dtuhidd answers it once it has worked through everything
// before it. It makes its services for a new connection first and reads no message until then.
static BOOL answered(xpc_connection_t c, double seconds) {
    dispatch_semaphore_t done = dispatch_semaphore_create(0);
    __block BOOL ok = NO;
    xpc_connection_send_message_with_reply(c, message("IndigoKeyboardButtonEvent", keyPayload(0, 2), true),
        dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^(xpc_object_t reply) {
            ok = xpc_get_type(reply) != XPC_TYPE_ERROR;
            if (!ok) fprintf(stderr, "dtuhidd: %s\n", xpc_dictionary_get_string(reply, XPC_ERROR_KEY_DESCRIPTION));
            dispatch_semaphore_signal(done);
        });
    return dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(seconds * NSEC_PER_SEC))) == 0 && ok;
}

enum { kStart = 0, kMove = 1, kEnd = 2 };

static xpc_object_t pointAt(Screen s, double x, double y) {
    double px, py;
    toPanel(s, x, y, &px, &py);
    xpc_object_t point = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_double(point, "x", px);
    xpc_dictionary_set_double(point, "y", py);
    return point;
}

// One finger, or two of them, as when Option is held in the Simulator.
static void fingers(xpc_connection_t c, Screen s, uint64_t phase, xpc_object_t one, xpc_object_t two) {
    xpc_object_t p = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_value(p, "pointOne", one);
    if (two) xpc_dictionary_set_value(p, "pointTwo", two);
    xpc_dictionary_set_uint64(p, "eventType", phase);
    xpc_dictionary_set_uint64(p, "edge", 0);
    xpc_dictionary_set_uint64(p, "target", s.target);
    post(c, message("IndigoDigitizerEvent", p, false));
}

static void touch(xpc_connection_t c, Screen s, uint64_t phase, double x, double y) {
    fingers(c, s, phase, pointAt(s, x, y), NULL);
}

// A finger that rests, then moves in a straight line, 60 steps a second.
static void move(xpc_connection_t c, Screen s, double x1, double y1, double x2, double y2, double seconds, double first) {
    int steps = MAX(2, (int)lround(seconds * 60));
    touch(c, s, kStart, x1, y1);
    rest(first);
    double began = now();
    for (int i = 1; i <= steps; i++) {
        rest(began + seconds * i / steps - now());
        touch(c, s, kMove, x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps);
    }
}

// The USB keyboard usage of a character on a US keyboard, and whether it needs Shift.
static BOOL usageOf(unichar ch, uint64_t *usage, BOOL *shift) {
    static const char *plain = "abcdefghijklmnopqrstuvwxyz1234567890\n\x1b\b\t -=[]\\\x01;'`,./";
    static const char *shifted = "ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%^&*()\x01\x01\x01\x01\x01_+{}|\x01:\"~<>?";
    if (ch < 8 || ch > 126) return NO;
    const char *found = strchr(plain, (char)ch);
    *shift = found == NULL;
    if (!found) found = strchr(shifted, (char)ch);
    if (!found) return NO;
    *usage = 4 + (uint64_t)(found - (*shift ? shifted : plain));
    return YES;
}

static void key(xpc_connection_t c, uint64_t usage, BOOL shift) {
    if (shift) { post(c, message("IndigoKeyboardButtonEvent", keyPayload(0xE1, 1), false)); rest(0.02); }
    post(c, message("IndigoKeyboardButtonEvent", keyPayload(usage, 1), false));
    rest(0.03);
    post(c, message("IndigoKeyboardButtonEvent", keyPayload(usage, 2), false));
    rest(0.02);
    if (shift) { post(c, message("IndigoKeyboardButtonEvent", keyPayload(0xE1, 2), false)); rest(0.02); }
}

int main(int argc, const char **argv) {
    @autoreleasepool {
        NSMutableArray<NSString *> *words = [NSMutableArray array];
        for (int i = 1; i < argc; i++) [words addObject:@(argv[i])];
        NSString *udid = nil, *which = nil, *turned = nil;
        while (words.count >= 2 && [words[0] hasPrefix:@"-"]) {
            if ([words[0] isEqual:@"-d"]) udid = words[1];
            else if ([words[0] isEqual:@"--screen"]) which = words[1];
            else if ([words[0] isEqual:@"--turned"]) turned = words[1];
            else stop([NSString stringWithFormat:@"Unknown option %@", words[0]]);
            [words removeObjectsInRange:NSMakeRange(0, 2)];
        }
        if (!udid || words.count == 0)
            stop(@"usage: duo-touch -d UDID [--screen inner|outer] [--turned rot0|rot90|rot180|rot270] "
                 "tap X Y | double X Y | press X Y SECONDS | swipe X1 Y1 X2 Y2 SECONDS | drag ... | "
                 "type TEXT | key NAME | wait SECONDS ... | screen");
        BOOL inner = [which isEqual:@"inner"];
        if (which && !inner && ![which isEqual:@"outer"]) stop(@"--screen is inner or outer.");
        Screen s = inner ? (Screen){3, 669, 951, 1} : (Screen){1, 466, 678, 0};
        NSArray *turns = @[ @"rot0", @"rot90", @"rot180", @"rot270" ];
        if (turned && ![turns containsObject:turned]) stop(@"--turned is rot0, rot90, rot180 or rot270.");
        // A busy Mac does not always answer at the first time.
        BOOL known = which && turned;
        for (int tries = 0; !known && tries < 4; tries++) known = askScreen(udid, which, &s);
        if (!known)
            fprintf(stderr, "The simulator did not say which screen is on, so the %s one is taken as it is built.\n",
                    inner ? "inner" : "outer");
        if (turned) s.turns = (int)[turns indexOfObject:turned];
        if ([words[0] isEqual:@"screen"]) {
            BOOL lying = s.turns % 2 == 1;
            printf("%s %.0f %.0f rot%d display %llu\n", s.target == 3 ? "inner" : "outer",
                   lying ? s.h : s.w, lying ? s.w : s.h, s.turns * 90, s.target);
            return 0;
        }

        id device = findDevice(udid);
        NSError *err = nil;
        mach_port_t port = ((mach_port_t (*)(id, SEL, NSString *, NSError **))objc_msgSend)(
            device, NSSelectorFromString(@"lookup:error:"), @SERVICE, &err);
        if (port == MACH_PORT_NULL) stop([NSString stringWithFormat:@"The simulator has no touch service: %@", err]);
        xpc_connection_t c = xpc_connection_create_from_endpoint(xpc_endpoint_create_mach_port_4sim(port, 0, 0));
        xpc_connection_enable_sim2host_4sim(c);
        xpc_connection_set_event_handler(c, ^(xpc_object_t e) {
            if (xpc_get_type(e) == XPC_TYPE_ERROR && e != XPC_ERROR_CONNECTION_INVALID)
                fprintf(stderr, "xpc: %s\n", xpc_dictionary_get_string(e, XPC_ERROR_KEY_DESCRIPTION));
        });
        xpc_connection_resume(c);
        if (!answered(c, 8)) stop(@"dtuhidd in the simulator did not answer.");
        // backboardd takes a moment to open the services that dtuhidd has just made.
        rest(0.3);

        NSDictionary *keys = @{ @"return": @0x28, @"escape": @0x29, @"delete": @0x2A, @"tab": @0x2B,
                                @"space": @0x2C, @"right": @0x4F, @"left": @0x50, @"down": @0x51, @"up": @0x52 };
        NSDictionary *counts = @{ @"tap": @2, @"double": @2, @"press": @3, @"swipe": @5, @"drag": @5,
                                  @"carry": @6, @"two": @7, @"type": @1, @"key": @1, @"wait": @1 };
        NSUInteger at = 0;
        while (at < words.count) {
            NSString *step = words[at++];
            NSNumber *count = counts[step];
            if (!count || at + count.unsignedIntegerValue > words.count)
                stop([NSString stringWithFormat:@"I do not know the step \"%@\", or it has too few words.", step]);
            NSArray<NSString *> *a = [words subarrayWithRange:NSMakeRange(at, count.unsignedIntegerValue)];
            at += a.count;
            double n[7] = {0};
            for (NSUInteger i = 0; i < a.count; i++) n[i] = a[i].doubleValue;
            double began = now();
            if ([step isEqual:@"tap"] || [step isEqual:@"double"]) {
                for (int i = 0; i < ([step isEqual:@"double"] ? 2 : 1); i++) {
                    if (i > 0) rest(0.1);
                    touch(c, s, kStart, n[0], n[1]);
                    rest(0.07);
                    touch(c, s, kEnd, n[0], n[1]);
                }
            } else if ([step isEqual:@"press"]) {
                touch(c, s, kStart, n[0], n[1]);
                rest(n[2]);
                touch(c, s, kEnd, n[0], n[1]);
            } else if ([step isEqual:@"swipe"] || [step isEqual:@"drag"]) {
                move(c, s, n[0], n[1], n[2], n[3], n[4], 0);
                if ([step isEqual:@"drag"]) rest(0.35);
                touch(c, s, kEnd, n[2], n[3]);
            } else if ([step isEqual:@"carry"]) {
                move(c, s, n[0], n[1], n[2], n[3], n[4], 0.7);
                rest(n[5]);
                touch(c, s, kEnd, n[2], n[3]);
            } else if ([step isEqual:@"two"]) {
                xpc_object_t hand = pointAt(s, n[0], n[1]);
                fingers(c, s, kStart, hand, NULL);
                rest(1);
                int steps = MAX(2, (int)lround(n[6] * 60));
                double moves = now();
                fingers(c, s, kStart, hand, pointAt(s, n[2], n[3]));
                for (int i = 1; i <= steps; i++) {
                    rest(moves + n[6] * i / steps - now());
                    fingers(c, s, kMove, hand, pointAt(s, n[2] + (n[4] - n[2]) * i / steps, n[3] + (n[5] - n[3]) * i / steps));
                }
                fingers(c, s, kEnd, hand, pointAt(s, n[4], n[5]));
            } else if ([step isEqual:@"type"]) {
                for (NSUInteger i = 0; i < a[0].length; i++) {
                    uint64_t usage; BOOL shift;
                    if (!usageOf([a[0] characterAtIndex:i], &usage, &shift))
                        stop([NSString stringWithFormat:@"A US keyboard has no key for \"%@\".", [a[0] substringWithRange:NSMakeRange(i, 1)]]);
                    key(c, usage, shift);
                }
            } else if ([step isEqual:@"key"]) {
                if (!keys[a[0]]) stop([NSString stringWithFormat:@"I do not know the key %@.", a[0]]);
                key(c, [keys[a[0]] unsignedLongLongValue], NO);
            } else {
                rest(n[0]);
            }
            printf("%s %s at %.3f for %.3f\n", step.UTF8String, [a componentsJoinedByString:@" "].UTF8String, began, now() - began);
            fflush(stdout);
        }
        // dtuhidd drops what it has not read when the connection goes, so it gets time to read.
        if (!answered(c, 3)) fprintf(stderr, "dtuhidd did not confirm the last step.\n");
        rest(0.15);
        xpc_connection_cancel(c);
    }
    return 0;
}
