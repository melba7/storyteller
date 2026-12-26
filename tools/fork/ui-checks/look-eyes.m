// The eyes of look-sim.m, which includes this file: it finds the simulator's screens, reads them
// straight from their memory (as Device Hub draws them), sees how much of a picture has changed and
// writes pictures to files.

// Every sixth pixel in both directions is enough to see whether anything moves. A blinking caret
// changes about ten of those, a small spinner thirty.
#define STEP 6
#define STILL 15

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

// The part of the screen that one looks at, from the left to the right of the picture as it is held
// (0 to 1), and the pixels that show it.
typedef struct { double from, to; } Part;
static const Part ALL = {0, 1};

static CGRect pixelsOf(IOSurface *surface, unsigned orientation, Part part) {
    double w = surface.width, h = surface.height, share = part.to - part.from;
    CGRect found = CGRectMake(w * part.from, 0, w * share, h);
    if (orientation == 2) found = CGRectMake(w * (1 - part.to), 0, w * share, h);
    if (orientation == 3) found = CGRectMake(0, h * (1 - part.to), w, h * share);
    if (orientation == 4) found = CGRectMake(0, h * part.from, w, h * share);
    return CGRectIntegral(found);
}

typedef struct { uint32_t *points; size_t count; } Sample;

static Sample sampleOf(IOSurface *surface, CGRect part) {
    Sample sample = {NULL, 0};
    if (!surface) return sample;
    [surface lockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    size_t w = MIN(CGRectGetMaxX(part), surface.width), h = MIN(CGRectGetMaxY(part), surface.height), row = surface.bytesPerRow;
    const uint8_t *base = surface.baseAddress;
    sample.points = malloc((w / STEP + 1) * (h / STEP + 1) * 4);
    for (size_t y = CGRectGetMinY(part) + STEP / 2; y < h; y += STEP)
        for (size_t x = CGRectGetMinX(part) + STEP / 2; x < w; x += STEP)
            sample.points[sample.count++] = *(const uint32_t *)(base + y * row + x * 4);
    [surface unlockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    return sample;
}

// The sharp edges on the two sides of the hinge, which lies across the middle of the open phone's
// longer side. A page has hundreds on each. The phone's round corners and the fold itself are left out.
typedef struct { size_t side[2]; } Edges;
#define SHARP 24

static Edges edgesIn(IOSurface *surface) {
    Edges found = {{0, 0}};
    if (!surface) return found;
    [surface lockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    size_t w = surface.width, h = surface.height, row = surface.bytesPerRow;
    const uint8_t *base = surface.baseAddress;
    for (size_t y = h / 20; y < h * 19 / 20; y += STEP) {
        if (y > h * 9 / 20 && y < h * 11 / 20) continue;
        for (size_t x = w / 10; x < w * 9 / 10; x += STEP) {
            const uint8_t *p = base + y * row + x * 4;
            if (abs(p[0] - p[4]) > SHARP || abs(p[1] - p[5]) > SHARP || abs(p[2] - p[6]) > SHARP) found.side[y > h / 2]++;
        }
    }
    [surface unlockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
    return found;
}

// Whether iOS still blurs one side of the hinge: then that has lost all its edges.
static BOOL blurred(Edges before, Edges now) {
    for (int i = 0; i < 2; i++)
        if (before.side[i] >= 20 && now.side[i] < before.side[i] / 20) return YES;
    return NO;
}

// How many of the points differ between two looks at the screen.
static size_t moved(Sample a, Sample b) {
    if (a.count != b.count || a.count == 0) return SIZE_MAX;
    size_t n = 0;
    for (size_t i = 0; i < a.count; i++) {
        if (a.points[i] == b.points[i]) continue;
        for (int shift = 0; shift < 24; shift += 8) {
            int d = (int)((a.points[i] >> shift) & 255) - (int)((b.points[i] >> shift) & 255);
            if (d > 8 || d < -8) { n++; break; }
        }
    }
    return n;
}

// How many different colours a look holds, to tell an empty page from a full one.
static size_t coloursIn(Sample sample) {
    NSMutableSet *seen = [NSMutableSet set];
    for (size_t i = 0; i < sample.count; i += 11) [seen addObject:@(sample.points[i] & 0xf0f0f0)];
    return seen.count;
}

// How much of these pixels is black, from 0 to 1. Between the two halves of the open phone there is
// a black gap, with a short handle in it.
static double blackIn(IOSurface *surface, CGRect part) {
    Sample sample = sampleOf(surface, part);
    size_t black = 0;
    for (size_t i = 0; i < sample.count; i++) black += (sample.points[i] & 0xf0f0f0) == 0;
    free(sample.points);
    return sample.count ? (double)black / sample.count : 0;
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

// All pixels of the screen. The simulator can draw while they are copied, and one half would then be
// older than the other: so it copies them until two copies are the same, a few times at most.
static NSData *pixelsIn(IOSurface *surface) {
    NSData *last = nil;
    for (int tries = 0; tries < 8; tries++) {
        [surface lockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
        NSData *now = [NSData dataWithBytes:surface.baseAddress length:surface.bytesPerRow * surface.height];
        [surface unlockWithOptions:kIOSurfaceLockReadOnly seed:NULL];
        if ([now isEqualToData:last]) break;
        last = now;
    }
    return last;
}

// Copies the pixels of this part and writes them to a small JPEG and a full PNG, if they are asked
// for, while the program goes on.
static NSString *takePicture(IOSurface *surface, CGRect part, unsigned orientation, NSString *png, NSString *jpg, double scale) {
    if (!surface) return @"no screen to take a picture of";
    dispatch_semaphore_wait(room, DISPATCH_TIME_FOREVER);
    size_t w = surface.width, h = surface.height, row = surface.bytesPerRow;
    NSData *pixels = pixelsIn(surface);
    dispatch_group_async(writing, dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)pixels);
        CGImageRef whole = CGImageCreate(w, h, 8, 32, row, space, kCGImageAlphaNoneSkipFirst | kCGBitmapByteOrder32Little, provider, NULL, false, kCGRenderingIntentDefault);
        CGImageRef image = CGImageCreateWithImageInRect(whole, part);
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
        CGImageRelease(whole);
        CGDataProviderRelease(provider);
        CGColorSpaceRelease(space);
        dispatch_semaphore_signal(room);
    });
    return nil;
}
