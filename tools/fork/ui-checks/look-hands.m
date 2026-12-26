// The hands of look-sim.m, which includes this file: it folds and turns the phone, turns it dark or
// light, and moves one finger over the open iPhone Duo, which puts the app into one half of the
// screen (Split View). simctl and devicectl have no word for any of the last two, and links lead to
// the app wherever it is.
//
// Almost everything goes to dtuhidd, a program inside the simulator, as from Xcode's Device Hub.

// The fold and the shape of its messages are duo-hinge's. Its own `main` is not needed here.
#define main duo_hinge_main
#include "duo-hinge.m"
#undef main

#include <mach/mach.h>

#define FINGER "com.apple.coredevice.feature.remote.hid.digitizer"

// A connection to one of the simulator's services, which stays open. duo-hinge has to wait a second
// after every message, because the simulator forgets one whose sender leaves at once.
static xpc_connection_t connectionTo(id device, NSString *service, NSString **problem) {
    NSError *err = nil;
    mach_port_t port = ((mach_port_t (*)(id, SEL, NSString *, NSError **))objc_msgSend)(
        device, NSSelectorFromString(@"lookup:error:"), service, &err);
    if (port == MACH_PORT_NULL) {
        *problem = [NSString stringWithFormat:@"the simulator has no %@: %@", service, err.localizedDescription];
        return nil;
    }
    xpc_connection_t to = xpc_connection_create_from_endpoint(xpc_endpoint_create_mach_port_4sim(port));
    xpc_connection_enable_sim2host_4sim(to);
    xpc_connection_set_event_handler(to, ^(xpc_object_t e) { (void)e; });
    xpc_connection_resume(to);
    return to;
}

static xpc_object_t messageTo(const char *service, const char *type, xpc_object_t payload) {
    xpc_object_t message = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_string(message, "messageType", type);
    xpc_dictionary_set_string(message, "featureIdentifier", service);
    xpc_dictionary_set_value(message, "payload", payload);
    return message;
}

// Waits until the simulator has worked through everything that was sent before.
static BOOL taken(xpc_connection_t connection, xpc_object_t message) {
    xpc_dictionary_set_bool(message, "isBarrier", true);
    return xpc_get_type(xpc_connection_send_message_with_reply_sync(connection, message)) != XPC_TYPE_ERROR;
}

// Sends one reading of the phone's sensors: its fold or how it is held.
static NSString *sendReading(id device, NSData *data) {
    static xpc_connection_t sensors = nil;
    NSString *problem = nil;
    if (!sensors) sensors = connectionTo(device, @SERVICE, &problem);
    if (!sensors) return problem;
    xpc_object_t payload = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_uint64(payload, "usagePage", 0xFF61);
    xpc_dictionary_set_uint64(payload, "usage", 91);
    xpc_dictionary_set_uint64(payload, "version", 0);
    xpc_dictionary_set_data(payload, "data", data.bytes, data.length);
    xpc_connection_send_message(sensors, messageTo(SERVICE, "IndigoVendorDefinedEvent", payload));
    if (taken(sensors, xpc_dictionary_create(NULL, NULL, 0))) return nil;
    sensors = nil;
    return @"the simulator did not take the fold";
}

// Turns an ordinary iPhone, which does not take the Duo's reading. This is the event that the
// Simulator app sent for it: 108 bytes with the kind of event ("the phone was turned", from outside),
// the length of what it says, and UIKit's number for how the phone is held now.
static NSString *turnPhone(id device, NSString *held) {
    NSError *err = nil;
    mach_port_t port = ((mach_port_t (*)(id, SEL, NSString *, NSError **))objc_msgSend)(
        device, NSSelectorFromString(@"lookup:error:"), @"PurpleWorkspacePort", &err);
    if (port == MACH_PORT_NULL) return [NSString stringWithFormat:@"the simulator cannot be turned: %@", err.localizedDescription];
    union { mach_msg_header_t head; uint32_t words[28]; } message = {0};
    message.head.msgh_bits = MACH_MSGH_BITS(MACH_MSG_TYPE_COPY_SEND, 0);
    message.head.msgh_size = 108;
    message.head.msgh_remote_port = port;
    message.head.msgh_id = 0x7B;
    message.words[6] = 50 | 0x20000;
    message.words[18] = 4;
    message.words[19] = (uint32_t)[@[ @"", @"portrait", @"", @"landscape-left", @"landscape-right" ] indexOfObject:held];
    return mach_msg_send(&message.head) == KERN_SUCCESS ? nil : @"the simulator did not take the turn";
}

// Turns the phone dark or light, as `simctl ui appearance` does.
static NSString *setLook(id device, BOOL dark) {
    NSError *err = nil;
    SEL set = NSSelectorFromString(@"setUIInterfaceStyle:error:");
    if (![device respondsToSelector:set]) return @"this simulator cannot be turned dark or light";
    BOOL ok = ((BOOL (*)(id, SEL, long, NSError **))objc_msgSend)(device, set, dark ? 2 : 1, &err);
    return ok ? nil : [NSString stringWithFormat:@"the look did not change: %@", err.localizedDescription];
}

// --- The finger ------------------------------------------------------------------------------

// The open phone in points, as it is held, and dtuhidd's number for that screen. The glass itself is
// built upright and lies on its side then.
#define WIDE 951.0
#define HIGH 669.0
#define INNER 3

enum { DOWN = 0, MOVE = 1, UP = 2 };

static void touch(xpc_connection_t hand, uint64_t phase, double x, double y, uint64_t edge) {
    xpc_object_t point = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_double(point, "x", y / HIGH);
    xpc_dictionary_set_double(point, "y", 1 - x / WIDE);
    xpc_object_t payload = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_value(payload, "pointOne", point);
    xpc_dictionary_set_uint64(payload, "eventType", phase);
    xpc_dictionary_set_uint64(payload, "edge", edge);
    xpc_dictionary_set_uint64(payload, "target", INNER);
    xpc_connection_send_message(hand, messageTo(FINGER, "IndigoDigitizerEvent", payload));
}

// Moves a finger over the open phone, 60 steps a second: {"edge": 4, "path": [[x, y, seconds], …]}.
// It touches at the first place, takes so many seconds to each of the next ones, and lets go at the
// last. `edge` is the edge of the screen it comes from (4 is the one below the home indicator), or 0.
static NSString *moveFinger(id device, NSDictionary *finger) {
    static xpc_connection_t hand = nil;
    NSString *problem = nil;
    if (!hand && !(hand = connectionTo(device, @FINGER, &problem))) return problem;
    // A key that is no key. dtuhidd makes its services for a new connection first and reads nothing
    // until then, and iOS needs a moment more to listen to them.
    xpc_object_t none = xpc_dictionary_create(NULL, NULL, 0);
    xpc_dictionary_set_uint64(none, "usageCode", 0);
    xpc_dictionary_set_uint64(none, "state", 2);
    if (!taken(hand, messageTo(FINGER, "IndigoKeyboardButtonEvent", none))) {
        hand = nil;
        return @"the simulator did not take the finger";
    }
    usleep(300 * 1000);
    uint64_t edge = [finger[@"edge"] unsignedLongLongValue];
    double x = 0, y = 0;
    BOOL down = NO;
    for (NSArray<NSNumber *> *place in finger[@"path"]) {
        double toX = place[0].doubleValue, toY = place[1].doubleValue, seconds = place[2].doubleValue;
        if (!down) touch(hand, DOWN, toX, toY, edge);
        int steps = down ? MAX(1, lround(seconds * 60)) : 0;
        for (int i = 1; i <= steps; i++) {
            usleep(1e6 * seconds / steps);
            touch(hand, MOVE, x + (toX - x) * i / steps, y + (toY - y) * i / steps, edge);
        }
        down = YES;
        x = toX;
        y = toY;
    }
    if (down) touch(hand, UP, x, y, edge);
    return taken(hand, messageTo(FINGER, "IndigoKeyboardButtonEvent", none)) ? nil : @"the simulator lost the finger";
}
