// When two fingers touch the trackpad of a Mac, and when they let go. The engine tells a page only that something
// moved, so fingers that rest look the same as fingers that are gone. This listens to what comes to Dockyard's own
// windows and to nothing else, so macOS has nothing to ask.
//
// start(done) begins to listen, and calls done after each change. now() says how it is: the number of the gesture,
// whether the fingers are down, how many milliseconds ago they let go, and whether macOS took the gesture away.
// Made by `node native.mjs`, on a Mac.
#import <Cocoa/Cocoa.h>
#include <node_api.h>

static id listening;
static double number, ended;
static bool down, lost;

static double clockNow(void) { return NSProcessInfo.processInfo.systemUptime * 1000; }

static napi_value start(napi_env env, napi_callback_info info) {
  size_t n = 1;
  napi_value done, name;
  napi_get_cb_info(env, info, &n, &done, NULL, NULL);
  napi_valuetype type = napi_undefined;
  if (n) napi_typeof(env, done, &type);
  if (type != napi_function) { napi_throw_type_error(env, NULL, "start needs a function"); return NULL; }
  if (listening) return NULL;
  napi_create_string_utf8(env, "fingers", NAPI_AUTO_LENGTH, &name);
  napi_threadsafe_function f;
  if (napi_create_threadsafe_function(env, done, NULL, name, 0, 1, NULL, NULL, NULL, NULL, &f) != napi_ok) return NULL;
  napi_unref_threadsafe_function(env, f); // it keeps nothing open
  listening = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskScrollWheel handler:^NSEvent *(NSEvent *e) {
    if (e.phase & NSEventPhaseBegan) {
      number++;
      down = true;
      lost = false;
    } else if (down && (e.phase & (NSEventPhaseEnded | NSEventPhaseCancelled))) {
      down = false;
      lost = (e.phase & NSEventPhaseCancelled) != 0;
      // When it happened, and not when Dockyard came to it
      double at = e.timestamp * 1000, here = clockNow();
      ended = at > here - 5000 && at <= here ? at : here;
    } else return e;
    napi_call_threadsafe_function(f, NULL, napi_tsfn_nonblocking);
    return e;
  }];
  return NULL;
}

static napi_value now(napi_env env, napi_callback_info info) {
  napi_value out, x;
  napi_create_object(env, &out);
  napi_create_double(env, number, &x);
  napi_set_named_property(env, out, "number", x);
  napi_get_boolean(env, down, &x);
  napi_set_named_property(env, out, "down", x);
  napi_create_double(env, down ? 0 : clockNow() - ended, &x);
  napi_set_named_property(env, out, "ago", x);
  napi_get_boolean(env, lost, &x);
  napi_set_named_property(env, out, "lost", x);
  return out;
}

NAPI_MODULE_INIT() {
  napi_value f;
  napi_create_function(env, "start", NAPI_AUTO_LENGTH, start, NULL, &f);
  napi_set_named_property(env, exports, "start", f);
  napi_create_function(env, "now", NAPI_AUTO_LENGTH, now, NULL, &f);
  napi_set_named_property(env, exports, "now", f);
  return exports;
}
