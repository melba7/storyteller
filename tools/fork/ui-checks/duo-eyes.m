// duo-drive.sh puts this into the app at its start (DYLD_INSERT_LIBRARIES), as tour.sh does with
// freeze.m. It is the eyes of a script that drives the app with duo-touch: nothing else can read
// the open iPhone Duo's screen in the points a touch is given in.
//
// It writes two files into the app's own folder for passing things (tmp/duo-eyes):
//   touches.log  one line for every finger that comes down or goes up, where iOS says it was, one
//                for who watches it, and one for every gesture that begins, ends or gives up, so one
//                can read who took it. Also one for every change of the app's window: its size, where
//                its corner lies in the scene, and which page is just coming or leaving
//   tree.json    everything on the screen that has a name, with its place, written each time the
//                Mac sends the notice "duo.eyes.look" (xcrun simctl spawn UDID notifyutil -p ...)
// Places are points of the screen as it is seen, the same that duo-touch takes.
#import <UIKit/UIKit.h>
#import <dlfcn.h>
#import <notify.h>
#import <objc/message.h>
#import <objc/runtime.h>

static NSString *folder(void) {
  static NSString *path;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    path = [NSTemporaryDirectory() stringByAppendingPathComponent:@"duo-eyes"];
    [NSFileManager.defaultManager createDirectoryAtPath:path
                            withIntermediateDirectories:YES
                                             attributes:nil
                                                  error:nil];
  });
  return path;
}

static void note(NSString *line) {
  static NSFileHandle *log;
  if (!log) {
    NSString *path = [folder() stringByAppendingPathComponent:@"touches.log"];
    [NSFileManager.defaultManager createFileAtPath:path contents:nil attributes:nil];
    log = [NSFileHandle fileHandleForWritingAtPath:path];
  }
  [log writeData:[[line stringByAppendingString:@"\n"] dataUsingEncoding:NSUTF8StringEncoding]];
}

// For a film (speed.sh): with DUO_EYES_MARK set, a small square in every corner of the screen
// turns from black to white, or back, each time a finger comes down. The film then shows the
// moment of the touch itself, whichever way the screen is turned.
// The squares lie in a window of their own over the app, and with it the app turns differently: iOS
// asks the topmost window whether the screen may turn, and no longer waits for a player that slides
// away, so the app stays upright. duo-drive.sh hands on an empty word when no film is made.
static void mark(UIWindow *from) {
  static UIWindow *corners;
  static BOOL white;
  const char *wanted = getenv("DUO_EYES_MARK");
  if (!wanted || !*wanted || !from.windowScene) return;
  CGRect all = from.windowScene.coordinateSpace.bounds;
  if (!corners || corners.windowScene != from.windowScene) {
    corners = [[UIWindow alloc] initWithWindowScene:from.windowScene];
    corners.windowLevel = UIWindowLevelStatusBar + 50;
    corners.userInteractionEnabled = NO;
    corners.backgroundColor = UIColor.clearColor;
    corners.hidden = NO;
    for (int i = 0; i < 4; i++) [corners addSubview:[UIView new]];
  }
  corners.frame = all;
  white = !white;
  CGFloat side = 14;
  for (int i = 0; i < 4; i++) {
    UIView *square = corners.subviews[i];
    square.frame = CGRectMake(i % 2 ? all.size.width - side : 0, i / 2 ? all.size.height - side : 0, side, side);
    square.backgroundColor = white ? UIColor.whiteColor : UIColor.blackColor;
  }
}

// Which of React Native's and its libraries' own recognizers have a finger that came down. One that
// is missing here can't end a press or take a drag, however right its rules are.
static void noteWatchers(UITouch *touch) {
  NSMutableOrderedSet *names = [NSMutableOrderedSet orderedSet];
  for (UIGestureRecognizer *gesture in touch.gestureRecognizers) {
    NSString *name = NSStringFromClass(gesture.class);
    if ([name hasPrefix:@"RN"] || [name hasPrefix:@"RCT"]) [names addObject:name];
  }
  note([@"  watched by " stringByAppendingString:[names.array componentsJoinedByString:@" "]]);
  // Whom a drag tells of itself. One that the guard forgot can't end a press either.
  for (UIGestureRecognizer *gesture in touch.gestureRecognizers) {
    if (![NSStringFromClass(gesture.class) isEqual:@"RNBetterPanGestureRecognizer"]) continue;
    @try {
      note([NSString stringWithFormat:@"  tells %@", [[[gesture valueForKey:@"targets"] description]
                                                       stringByReplacingOccurrencesOfString:@"\n"
                                                                                 withString:@" "]]);
    } @catch (NSException *problem) {
      note(@"  tells nobody knows whom");
    }
  }
}

// How long the app is busy right after a finger came down, in milliseconds: what "busy=" of
// duo-steps.sh wrote. The phone is busy like that while it starts or opens a player, and then the
// finger's way comes to the app late and all at once.
static useconds_t busy(void) {
  NSString *file = [folder() stringByAppendingPathComponent:@"busy"];
  NSString *words = [NSString stringWithContentsOfFile:file encoding:NSUTF8StringEncoding error:nil];
  return (useconds_t)MAX(0, MIN(2000, words.intValue)) * 1000;
}

// How fast the app's pages slide: what "slides=" of duo-steps.sh wrote, 1 when nothing is. A fold that
// comes some time after a touch still meets a slide that is five times as slow.
static float slideSpeed(void) {
  NSString *file = [folder() stringByAppendingPathComponent:@"slides"];
  NSString *words = [NSString stringWithContentsOfFile:file encoding:NSUTF8StringEncoding error:nil];
  return words.floatValue > 0 ? words.floatValue : 1;
}

// Every touch passes here on its way into the app.
static void (*sendBefore)(id, SEL, UIEvent *);
static void sendAndNote(UIApplication *app, SEL _cmd, UIEvent *event) {
  if (event.type == UIEventTypeTouches) {
    for (UITouch *touch in event.allTouches) {
      UIWindow *window = touch.window;
      NSString *phase = touch.phase == UITouchPhaseBegan       ? @"down"
                        : touch.phase == UITouchPhaseEnded     ? @"up"
                        : touch.phase == UITouchPhaseCancelled ? @"cancelled"
                                                               : nil;
      if (!phase || !window) continue;
      if (touch.phase == UITouchPhaseBegan) {
        mark(window);
        for (UIWindow *each in window.windowScene.windows) each.layer.speed = slideSpeed();
      }
      CGPoint at = [window convertPoint:[touch locationInView:nil]
                      toCoordinateSpace:window.screen.coordinateSpace];
      CGSize screen = window.screen.bounds.size;
      // "late" is how long the touch waited for the app's main thread, in milliseconds.
      note([NSString stringWithFormat:@"%@ %.1f %.1f screen %.0fx%.0f window %.0fx%.0f time %.3f late %.0f",
                                      phase, at.x, at.y, screen.width, screen.height,
                                      window.bounds.size.width, window.bounds.size.height,
                                      NSDate.date.timeIntervalSince1970,
                                      (NSProcessInfo.processInfo.systemUptime - touch.timestamp) * 1000]);
    }
  }
  sendBefore(app, _cmd, event);
  if (event.type != UIEventTypeTouches) return;
  for (UITouch *touch in event.allTouches) {
    if (touch.phase != UITouchPhaseBegan) continue;
    noteWatchers(touch);
    usleep(busy());
  }
}

// Every gesture passes here when it changes. How it goes on moving is left out.
static void (*stateBefore)(id, SEL, UIGestureRecognizerState);
static void stateAndNote(UIGestureRecognizer *gesture, SEL _cmd, UIGestureRecognizerState state) {
  stateBefore(gesture, _cmd, state);
  NSString *what = state == UIGestureRecognizerStateBegan       ? @"began"
                   : state == UIGestureRecognizerStateEnded     ? @"ended"
                   : state == UIGestureRecognizerStateCancelled ? @"cancelled"
                   : state == UIGestureRecognizerStateFailed    ? @"failed"
                                                                : nil;
  if (!what || !gesture.view) return;
  CGPoint at = [gesture locationInView:nil];
  // A drag that begins and ends with the page at the same place has moved nothing.
  NSString *page = @"";
  if ([gesture isKindOfClass:UIPanGestureRecognizer.class] && [gesture.view isKindOfClass:UIScrollView.class]) {
    UIScrollView *view = (UIScrollView *)gesture.view;
    page = [NSString stringWithFormat:@" page %.0f %.0f of %.0f %.0f%@", view.contentOffset.x, view.contentOffset.y,
                                      view.contentSize.width, view.contentSize.height,
                                      view.isScrollEnabled ? @"" : @" held fast"];
  }
  note([NSString stringWithFormat:@"  %@ %@ of %@ at %.0f %.0f time %.3f%@", what, NSStringFromClass(gesture.class),
                                  NSStringFromClass(gesture.view.class), at.x, at.y,
                                  NSDate.date.timeIntervalSince1970, page]);
}

// The app's own guard ends a press under a drag (PageSwipeGuard.swift). In which state it hears of
// the drag says why it did or did not.
static void (*toldBefore)(id, SEL, UIGestureRecognizer *);
static void tellAndNote(id guard, SEL _cmd, UIGestureRecognizer *drag) {
  static NSInteger last;
  if (drag.state != last)
    note([NSString stringWithFormat:@"  guard hears of %@ in state %ld time %.3f", NSStringFromClass(drag.class),
                                    (long)drag.state, NSDate.date.timeIntervalSince1970]);
  last = drag.state;
  toldBefore(guard, _cmd, drag);
}

static NSString *words(id value) {
  if ([value isKindOfClass:NSString.class]) return value;
  if ([value isKindOfClass:NSAttributedString.class]) return [value string];
  return @"";
}

// The app's windows, lowest first. iOS keeps menus and the keyboard in windows of its own.
static NSArray<UIWindow *> *windows(void) {
  NSArray *all = nil;
  SEL every = NSSelectorFromString(@"allWindowsIncludingInternalWindows:onlyVisibleWindows:");
  if ([UIWindow respondsToSelector:every])
    all = ((NSArray * (*)(id, SEL, BOOL, BOOL)) objc_msgSend)(UIWindow.class, every, YES, YES);
  if (all.count == 0) {
    NSMutableArray *found = [NSMutableArray array];
    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes)
      if ([scene isKindOfClass:UIWindowScene.class])
        [found addObjectsFromArray:((UIWindowScene *)scene).windows];
    all = found;
  }
  return [all sortedArrayUsingComparator:^NSComparisonResult(UIWindow *a, UIWindow *b) {
    return [@(a.windowLevel) compare:@(b.windowLevel)];
  }];
}

// Whether a touch in the middle of this view would reach it (or what it lies in), and not
// something that covers it, in its own window or in one above.
static BOOL reached(UIView *view, UIWindow *window, NSArray<UIWindow *> *above) {
  CGPoint middle = [view convertPoint:CGPointMake(CGRectGetMidX(view.bounds), CGRectGetMidY(view.bounds))
                               toView:window];
  for (UIWindow *other in above) {
    if (other.isHidden || other.screen != window.screen) continue;
    if ([other hitTest:[other convertPoint:middle fromWindow:window] withEvent:nil]) return NO;
  }
  UIView *top = [window hitTest:middle withEvent:nil];
  return top && ([top isDescendantOfView:view] || [view isDescendantOfView:top]);
}

static void visit(id element, UIWindow *window, NSArray *above, NSMutableArray *out, NSHashTable *seen, int depth) {
  if (!element || depth > 90 || out.count >= 6000 || [seen containsObject:element]) return;
  [seen addObject:element];
  UIView *view = [element isKindOfClass:UIView.class] ? element : nil;
  if (view && (view.isHidden || view.alpha < 0.01)) return;
  @try {
    CGRect box = view ? [view convertRect:view.bounds toCoordinateSpace:window.screen.coordinateSpace]
                      : [element accessibilityFrame];
    NSString *label = words([element accessibilityLabel]);
    NSString *name = [element respondsToSelector:@selector(accessibilityIdentifier)]
                         ? words([element accessibilityIdentifier])
                         : @"";
    NSString *text = @"";
    if ([element isKindOfClass:UILabel.class]) text = words([(UILabel *)element text]);
    else if ([element isKindOfClass:UIButton.class]) text = words([(UIButton *)element currentTitle]);
    else if ([element isKindOfClass:UITextView.class]) text = words([(UITextView *)element text]);
    else if ([element isKindOfClass:UITextField.class]) {
      UITextField *field = element;
      text = words(field.text.length > 0 ? field.text : field.placeholder);
    }
    BOOL counts = [element isAccessibilityElement];
    BOOL whole = isfinite(box.origin.x) && isfinite(box.origin.y) && isfinite(box.size.width) &&
                 isfinite(box.size.height);
    if (whole && (label.length > 0 || name.length > 0 || text.length > 0 || counts)) {
      [out addObject:@{
        @"label" : label,
        @"id" : name,
        @"text" : text,
        @"value" : words([element accessibilityValue]),
        @"kind" : NSStringFromClass([element class]),
        @"traits" : @([element accessibilityTraits]),
        @"element" : @(counts),
        @"reached" : @(view ? reached(view, window, above) : YES),
        @"depth" : @(depth),
        @"x" : @(box.origin.x),
        @"y" : @(box.origin.y),
        @"w" : @(box.size.width),
        @"h" : @(box.size.height),
      }];
    }
    for (UIView *child in view.subviews) visit(child, window, above, out, seen, depth + 1);
    NSArray *parts = [element respondsToSelector:@selector(accessibilityElements)] ? [element accessibilityElements] : nil;
    for (id part in parts) visit(part, window, above, out, seen, depth + 1);
  } @catch (NSException *problem) {
    // A view that will not say what it is has no name for the script either.
  }
}

// The pages that iOS holds, one line for each controller under the last: a page's own key, whether it
// is in the window, its place, and what lies in it from below. For a page that shows one thing and is
// another (a picture of itself left on top of it).
static void hold(UIViewController *one, int depth, NSMutableArray *out) {
  if (!one || depth > 40 || out.count >= 400) return;
  NSMutableString *line = [[@"" stringByPaddingToLength:depth * 2 withString:@" " startingAtIndex:0] mutableCopy];
  [line appendString:NSStringFromClass(one.class)];
  UIView *view = one.viewIfLoaded;
  SEL key = NSSelectorFromString(@"screenId");
  if ([view respondsToSelector:key]) [line appendFormat:@" %@", ((id (*)(id, SEL))objc_msgSend)(view, key)];
  if ([one isKindOfClass:UINavigationController.class]) {
    UINavigationController *stack = (UINavigationController *)one;
    [line appendFormat:@" bar %@, moving %@", stack.isNavigationBarHidden ? @"hidden" : @"shown",
                       stack.transitionCoordinator ? @"yes" : @"no"];
  }
  if ([one isKindOfClass:UITabBarController.class]) {
    UITabBar *bar = ((UITabBarController *)one).tabBar;
    CGRect box = [bar convertRect:bar.bounds toView:nil];
    [line appendFormat:@" tab bar %.0f %.0f %.0fx%.0f in %@", box.origin.x, box.origin.y, box.size.width,
                       box.size.height, NSStringFromClass(bar.superview.class)];
  }
  if (!view) [line appendString:@", not loaded"];
  else {
    CGRect box = [view convertRect:view.bounds toView:nil];
    NSMutableArray *parts = [NSMutableArray array];
    for (UIView *part in view.subviews) [parts addObject:NSStringFromClass(part.class)];
    [line appendFormat:@", %@ %.0f %.0f %.0fx%.0f, safe %@, in %@, holds %@", view.window ? @"in the window" : @"OUT",
                       box.origin.x, box.origin.y, box.size.width, box.size.height,
                       NSStringFromUIEdgeInsets(view.safeAreaInsets), NSStringFromClass(view.superview.class),
                       [parts componentsJoinedByString:@" "]];
  }
  [out addObject:line];
  for (UIViewController *child in one.childViewControllers) hold(child, depth + 1, out);
  if (one.presentedViewController.presentingViewController == one) hold(one.presentedViewController, depth + 1, out);
}

// Who is just moving a page in or out: the first one from the bottom that says so.
static UIViewController *mover(UIViewController *one, int depth) {
  if (!one || depth > 40) return nil;
  if (one.transitionCoordinator) return one;
  for (UIViewController *child in one.childViewControllers) {
    UIViewController *found = mover(child, depth + 1);
    if (found) return found;
  }
  return one.presentedViewController.presentingViewController == one ? mover(one.presentedViewController, depth + 1) : nil;
}

// How the app's window stands in its scene, and which page is just coming or leaving. A window that
// fills its scene has its corner at 0 0 and the scene's own size. iOS has windows of its own in the
// scene, for the keyboard, and one of them is the first after the guard has put the app's one back.
static NSString *stand(UIWindowScene *scene) {
  UIWindow *window = nil;
  for (UIWindow *each in scene.windows)
    if (!window && each.windowLevel == UIWindowLevelNormal) window = each;
  if (!window) return @"no window";
  CGSize room = scene.coordinateSpace.bounds.size, size = window.bounds.size;
  CGPoint corner = [window convertPoint:CGPointZero toCoordinateSpace:scene.coordinateSpace];
  UIViewController *moves = mover(window.rootViewController, 0);
  return [NSString stringWithFormat:@"window %.0fx%.0f at %.0f %.0f in %.0fx%.0f%@%@", size.width, size.height, corner.x,
                                    corner.y, room.width, room.height, window.isHidden ? @" hidden" : @"",
                                    moves ? [@" moves " stringByAppendingString:NSStringFromClass(moves.class)] : @""];
}
static void noteStand(NSString *when, UIWindowScene *scene) {
  note([NSString stringWithFormat:@"  %@%@ time %.3f", when, stand(scene), NSDate.date.timeIntervalSince1970]);
}

// "slow=slide" of duo-steps.sh: iOS's slow motion ends with the fold. So the fold meets a page that
// slides, and what the app does afterwards goes as fast as on a phone.
static void endSlowSlide(void) {
  NSString *file = [folder() stringByAppendingPathComponent:@"slow-slide"];
  int token;
  if (![NSFileManager.defaultManager fileExistsAtPath:file]) return;
  if (notify_register_check("com.apple.UIKit.SimulatorSlowMotionAnimationState", &token) != NOTIFY_STATUS_OK) return;
  notify_set_state(token, 0);
  notify_post("com.apple.UIKit.SimulatorSlowMotionAnimationState");
  notify_cancel(token);
}

// The moment in which iOS tells the app of its scene's new size or side, as the app's own guard hears
// it (WindowGuard.swift), and the next moment, in which the window has come along or was left behind.
@interface DuoEyesScene : NSObject
@end
@implementation DuoEyesScene
- (void)observeValueForKeyPath:(NSString *)path ofObject:(id)scene change:(NSDictionary *)change context:(void *)context {
  if (!NSThread.isMainThread) {
    note(@"  scene changed beside the main thread");
    return;
  }
  noteStand(@"scene changed, ", scene);
  endSlowSlide();
  dispatch_async(dispatch_get_main_queue(), ^{ noteStand(@"right after it, ", scene); });
}
@end

// Who takes the app's window from its scene and puts it back: the guard, when the window was left
// behind.
static void (*sceneBefore)(id, SEL, id);
static void sceneAndNote(UIWindow *window, SEL _cmd, UIWindowScene *scene) {
  UIWindowScene *old = window.windowScene;
  sceneBefore(window, _cmd, scene);
  if (window.windowLevel != UIWindowLevelNormal || (!scene && !old)) return;
  noteStand(scene ? @"put back, " : @"taken away, ", scene ?: old);
}

// How the app's window follows its scene while the phone folds or turns, for an app that lies on its
// side afterwards: one line for every change.
static void follow(void) {
  static NSString *last;
  static NSHashTable *watched;
  static DuoEyesScene *watcher;
  // Ten in iOS's slow motion ("slow=on" of duo-steps.sh).
  static float pace = 1;
  float (*times)(void) = dlsym(RTLD_DEFAULT, "UIAnimationDragCoefficient");
  if (times && times() != pace) {
    pace = times();
    note([NSString stringWithFormat:@"  every movement takes %.0f times as long, time %.3f", pace, NSDate.date.timeIntervalSince1970]);
  }
  if (!watched) {
    watched = [NSHashTable weakObjectsHashTable];
    watcher = [DuoEyesScene new];
  }
  for (UIScene *each in UIApplication.sharedApplication.connectedScenes) {
    if (![each isKindOfClass:UIWindowScene.class]) continue;
    UIWindowScene *scene = (UIWindowScene *)each;
    if (![watched containsObject:scene]) {
      [watched addObject:scene];
      [scene addObserver:watcher forKeyPath:@"effectiveGeometry" options:0 context:NULL];
    }
    NSString *line = stand(scene);
    if ([line isEqual:last]) continue;
    last = line;
    noteStand(@"", scene);
  }
}

static void look(void) {
  static int looks;
  NSMutableArray *pages = [NSMutableArray array];
  NSMutableArray *nodes = [NSMutableArray array];
  NSHashTable *seen = [NSHashTable hashTableWithOptions:NSPointerFunctionsObjectPointerPersonality];
  NSArray<UIWindow *> *all = windows();
  NSMutableArray *list = [NSMutableArray array];
  CGSize screen = CGSizeZero;
  for (NSUInteger i = 0; i < all.count; i++) {
    UIWindow *window = all[i];
    if (window.isHidden || !window.screen) continue;
    screen = window.screen.bounds.size;
    NSArray *above = [all subarrayWithRange:NSMakeRange(i + 1, all.count - i - 1)];
    NSUInteger before = nodes.count;
    visit(window, window, above, nodes, seen, 0);
    hold(window.rootViewController, 0, pages);
    [list addObject:@{
      @"kind" : NSStringFromClass(window.class),
      @"level" : @(window.windowLevel),
      @"w" : @(window.bounds.size.width),
      @"h" : @(window.bounds.size.height),
      @"nodes" : @(nodes.count - before),
    }];
  }
  NSDictionary *page = @{
    @"look" : @(++looks),
    @"time" : @(NSDate.date.timeIntervalSince1970),
    @"screen" : @{@"w" : @(screen.width), @"h" : @(screen.height)},
    @"windows" : list,
    @"pages" : pages,
    @"nodes" : nodes,
  };
  @try {
    NSData *data = [NSJSONSerialization dataWithJSONObject:page options:0 error:nil];
    [data writeToFile:[folder() stringByAppendingPathComponent:@"tree.json"] atomically:YES];
  } @catch (NSException *problem) {
    note([NSString stringWithFormat:@"no page: %@", problem.reason]);
  }
}

__attribute__((constructor)) static void begin(void) {
  Method send = class_getInstanceMethod(UIApplication.class, @selector(sendEvent:));
  sendBefore = (void (*)(id, SEL, UIEvent *))method_setImplementation(send, (IMP)sendAndNote);
  Method state = class_getInstanceMethod(UIGestureRecognizer.class, @selector(setState:));
  if (state && !getenv("DUO_EYES_PLAIN"))
    stateBefore = (void (*)(id, SEL, UIGestureRecognizerState))method_setImplementation(state, (IMP)stateAndNote);
  Class guard = NSClassFromString(@"Podcasts.PageSwipeGuard");
  Method told = class_getInstanceMethod(guard, NSSelectorFromString(@"changed:"));
  if (told && !getenv("DUO_EYES_PLAIN"))
    toldBefore = (void (*)(id, SEL, UIGestureRecognizer *))method_setImplementation(told, (IMP)tellAndNote);
  static int token;
  notify_register_dispatch("duo.eyes.look", &token, dispatch_get_main_queue(), ^(int t) {
    look();
  });
  if (!getenv("DUO_EYES_PLAIN")) {
    Method scene = class_getInstanceMethod(UIWindow.class, @selector(setWindowScene:));
    sceneBefore = (void (*)(id, SEL, id))method_setImplementation(scene, (IMP)sceneAndNote);
    NSTimer *often = [NSTimer timerWithTimeInterval:0.03 repeats:YES block:^(NSTimer *timer) { follow(); }];
    [NSRunLoop.mainRunLoop addTimer:often forMode:NSRunLoopCommonModes];
  }
  // iOS names its own buttons (Back, the tabs, a menu's rows) only when something asks for
  // names. XCTest switches that on the same way.
  void (*enable)(int) = dlsym(RTLD_DEFAULT, "_AXSSetAutomationEnabled");
  if (enable && !getenv("DUO_EYES_PLAIN")) enable(1);
  note([NSString stringWithFormat:@"start time %.3f names %d", NSDate.date.timeIntervalSince1970, enable != NULL]);
}
