// film-frames: reads a film of the simulator's screen (xcrun simctl io recordVideo) and prints one
// line for every picture in it, for speed-read.mjs:
//   SECONDS CHANGED UNLIKE-LAST TOUCH C1 C2 C3 C4
// SECONDS is the picture's time in the film. CHANGED is the part of the screen (0 to 1) that
// differs from the picture before. UNLIKE-LAST is the part that differs from the last picture
// before the next touch, or from the film's last picture after the last touch. TOUCH is 1 for the
// picture in which a finger came down: duo-eyes turns the four corners light or dark then, and C1
// to C4 are how light they are (0 to 255). The screen is read as a grid of 48 x 72 fields, and the
// corner fields are left out of the two parts.
//
// Build: clang -fobjc-arc -framework Foundation -framework AVFoundation -framework CoreMedia
//        -framework CoreVideo -o film-frames film-frames.m
#import <AVFoundation/AVFoundation.h>
#import <Foundation/Foundation.h>

enum { GW = 48, GH = 72, CELLS = GW * GH };

// How light a small square of the picture is, around the point (cx, cy).
static int light(const uint8_t *base, size_t row, size_t w, size_t h, long cx, long cy, long half) {
  long sum = 0, count = 0;
  for (long y = cy - half; y < cy + half; y += 2) {
    for (long x = cx - half; x < cx + half; x += 2) {
      if (x < 0 || y < 0 || x >= (long)w || y >= (long)h) continue;
      const uint8_t *p = base + (size_t)y * row + (size_t)x * 4;
      sum += (p[0] + 4 * p[1] + 3 * p[2]) / 8; // blue, green, red
      count++;
    }
  }
  return count ? (int)(sum / count) : 0;
}

static double unlike(const uint8_t *a, const uint8_t *b) {
  int differ = 0, counted = 0;
  for (int y = 0; y < GH; y++) {
    for (int x = 0; x < GW; x++) {
      if ((x < 2 || x >= GW - 2) && (y < 2 || y >= GH - 2)) continue;
      counted++;
      if (abs(a[y * GW + x] - b[y * GW + x]) > 14) differ++;
    }
  }
  return (double)differ / counted;
}

int main(int argc, const char **argv) {
  @autoreleasepool {
    if (argc != 2) { fprintf(stderr, "usage: film-frames FILM\n"); return 2; }
    AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:@(argv[1])] options:nil];
    NSError *error = nil;
    AVAssetReader *reader = [[AVAssetReader alloc] initWithAsset:asset error:&error];
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    AVAssetTrack *track = [asset tracksWithMediaType:AVMediaTypeVideo].firstObject;
#pragma clang diagnostic pop
    if (!reader || !track) { fprintf(stderr, "The film cannot be read: %s\n", error.description.UTF8String); return 2; }
    AVAssetReaderTrackOutput *output = [[AVAssetReaderTrackOutput alloc]
        initWithTrack:track
       outputSettings:@{(id)kCVPixelBufferPixelFormatTypeKey : @(kCVPixelFormatType_32BGRA)}];
    output.alwaysCopiesSampleData = NO;
    [reader addOutput:output];
    if (![reader startReading]) { fprintf(stderr, "The film cannot be read: %s\n", reader.error.description.UTF8String); return 2; }

    NSMutableData *grids = [NSMutableData data];
    NSMutableArray<NSString *> *starts = [NSMutableArray array];
    CMSampleBufferRef sample;
    while ((sample = [output copyNextSampleBuffer])) {
      CVImageBufferRef picture = CMSampleBufferGetImageBuffer(sample);
      if (picture) {
        CVPixelBufferLockBaseAddress(picture, kCVPixelBufferLock_ReadOnly);
        const uint8_t *base = CVPixelBufferGetBaseAddress(picture);
        size_t row = CVPixelBufferGetBytesPerRow(picture);
        size_t w = CVPixelBufferGetWidth(picture), h = CVPixelBufferGetHeight(picture);
        uint8_t grid[CELLS];
        for (int y = 0; y < GH; y++)
          for (int x = 0; x < GW; x++)
            grid[y * GW + x] = (uint8_t)light(base, row, w, h, (long)((x + 0.5) * w / GW), (long)((y + 0.5) * h / GH), 4);
        [grids appendBytes:grid length:CELLS];
        long in = 18;
        [starts addObject:[NSString stringWithFormat:@"%.4f|%d %d %d %d",
            CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sample)),
            light(base, row, w, h, in, in, 8), light(base, row, w, h, (long)w - in, in, 8),
            light(base, row, w, h, in, (long)h - in, 8), light(base, row, w, h, (long)w - in, (long)h - in, 8)]];
        CVPixelBufferUnlockBaseAddress(picture, kCVPixelBufferLock_ReadOnly);
      }
      CFRelease(sample);
    }
    const uint8_t *all = grids.bytes;
    NSUInteger count = starts.count;
    // A touch: at least three corners turn from dark to light or back between two pictures.
    NSMutableArray<NSNumber *> *touched = [NSMutableArray array];
    int before[4] = {0};
    for (NSUInteger i = 0; i < count; i++) {
      int now[4], turned = 0;
      sscanf([starts[i] componentsSeparatedByString:@"|"][1].UTF8String, "%d %d %d %d", &now[0], &now[1], &now[2], &now[3]);
      for (int c = 0; c < 4; c++) if (i && abs(now[c] - before[c]) > 90) turned++;
      memcpy(before, now, sizeof now);
      [touched addObject:@(turned >= 3)];
    }
    NSUInteger last = count ? count - 1 : 0;
    NSMutableArray<NSNumber *> *lasts = [NSMutableArray arrayWithCapacity:count];
    for (NSUInteger i = count; i-- > 0;) {
      [lasts insertObject:@(last) atIndex:0];
      if (touched[i].boolValue && i > 0) last = i - 1;
    }
    for (NSUInteger i = 0; i < count; i++) {
      NSArray<NSString *> *parts = [starts[i] componentsSeparatedByString:@"|"];
      printf("%s %.4f %.4f %d %s\n", parts[0].UTF8String, i ? unlike(all + i * CELLS, all + (i - 1) * CELLS) : 0.0,
             unlike(all + i * CELLS, all + lasts[i].unsignedIntegerValue * CELLS), touched[i].boolValue, parts[1].UTF8String);
    }
    return count ? 0 : 1;
  }
}
