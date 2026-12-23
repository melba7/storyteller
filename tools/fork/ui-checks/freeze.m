// tour.sh puts this into the app at its start (DYLD_INSERT_LIBRARIES) for the flow "settings-again".
// It does for every text what iOS 27's search field does for its own, also when it is long gone: it
// listens on the main queue to the notification that a text storage sends. So each text measured on
// the JavaScript thread waits for the main thread, and 2 ms are added, so that a page that slides in
// meets such a wait every time. Without TextNoticeGuard.swift the app then stands still for good.
#import <UIKit/UIKit.h>
#import <unistd.h>

__attribute__((constructor)) static void begin(void) {
  NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
  [center addObserverForName:NSTextStorageWillProcessEditingNotification
                      object:nil
                       queue:nil
                  usingBlock:^(NSNotification *note) {
                    if (!NSThread.isMainThread) usleep(2000);
                  }];
  [center addObserverForName:NSTextStorageDidProcessEditingNotification
                      object:nil
                       queue:NSOperationQueue.mainQueue
                  usingBlock:^(NSNotification *note){
                  }];
}
