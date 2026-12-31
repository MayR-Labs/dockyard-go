// Where a Mac is, as macOS tells it. The engine never asks macOS, so this does, from inside of Dockyard:
// the question then has Dockyard's name, and the answer is under Privacy & Security, Location Services.
//
// state() says what was answered so far, and find(done) looks once. Made by `node native.mjs`, on a Mac.
#import <CoreLocation/CoreLocation.h>
#include <node_api.h>

typedef struct { const char *is; double lat, lon, near; } Found;

static const char *stateNow(CLAuthorizationStatus s) {
  // macOS asks for no app that doesn't say why, such as the bare engine while Dockyard is being made
  if (![NSBundle.mainBundle objectForInfoDictionaryKey:@"NSLocationWhenInUseUsageDescription"]) return "none";
  if (![CLLocationManager locationServicesEnabled]) return "off";
  switch (s) {
    case kCLAuthorizationStatusNotDetermined: return "ask";
    case kCLAuthorizationStatusAuthorizedAlways: return "yes";
    default: return "no";
  }
}

static void tell(napi_env env, napi_value done, void *context, void *data) {
  Found *f = data;
  if (env) {
    napi_value self, args[4];
    napi_get_undefined(env, &self);
    napi_create_string_utf8(env, f->is, NAPI_AUTO_LENGTH, &args[0]);
    napi_create_double(env, f->lat, &args[1]);
    napi_create_double(env, f->lon, &args[2]);
    napi_create_double(env, f->near, &args[3]);
    napi_call_function(env, self, done, 4, args, NULL);
  }
  free(f);
}

@interface DockyardWhere : NSObject <CLLocationManagerDelegate>
@property(strong) CLLocationManager *manager;
@property napi_threadsafe_function done;
@property BOOL looking;
@end

/** Those that wait for macOS. Only the main thread has it */
static NSMutableSet<DockyardWhere *> *waiting;

@implementation DockyardWhere
- (void)end:(const char *)is at:(CLLocation *)at {
  if (![waiting containsObject:self]) return;
  Found *f = malloc(sizeof(Found));
  *f = (Found){is, at.coordinate.latitude, at.coordinate.longitude, at.horizontalAccuracy};
  napi_call_threadsafe_function(self.done, f, napi_tsfn_nonblocking);
  napi_release_threadsafe_function(self.done, napi_tsfn_release);
  self.manager.delegate = nil;
  [waiting removeObject:self];
}
- (void)look {
  const char *is = stateNow(self.manager.authorizationStatus);
  if (!strcmp(is, "ask")) return [self.manager requestWhenInUseAuthorization];
  if (strcmp(is, "yes")) return [self end:is at:nil];
  if (self.looking) return;
  self.looking = YES;
  [self.manager requestLocation];
}
/** It also comes once at the start */
- (void)locationManagerDidChangeAuthorization:(CLLocationManager *)manager {
  if (manager.authorizationStatus != kCLAuthorizationStatusNotDetermined) [self look];
}
- (void)locationManager:(CLLocationManager *)manager didUpdateLocations:(NSArray<CLLocation *> *)all { [self end:"yes" at:all.lastObject]; }
- (void)locationManager:(CLLocationManager *)manager didFailWithError:(NSError *)error { [self end:error.code == kCLErrorDenied ? "no" : "lost" at:nil]; }
@end

static napi_value state(napi_env env, napi_callback_info info) {
  napi_value out;
  napi_create_string_utf8(env, stateNow([CLLocationManager new].authorizationStatus), NAPI_AUTO_LENGTH, &out);
  return out;
}

static napi_value find(napi_env env, napi_callback_info info) {
  size_t n = 1;
  napi_value done, name;
  napi_get_cb_info(env, info, &n, &done, NULL, NULL);
  napi_valuetype type = napi_undefined;
  if (n) napi_typeof(env, done, &type);
  if (type != napi_function) { napi_throw_type_error(env, NULL, "find needs a function"); return NULL; }
  napi_create_string_utf8(env, "where", NAPI_AUTO_LENGTH, &name);
  DockyardWhere *w = [DockyardWhere new];
  napi_threadsafe_function f;
  if (napi_create_threadsafe_function(env, done, NULL, name, 0, 1, NULL, NULL, NULL, tell, &f) != napi_ok) return NULL;
  napi_unref_threadsafe_function(env, f); // it keeps nothing open
  w.done = f;
  if (!waiting) waiting = [NSMutableSet new];
  [waiting addObject:w];
  w.manager = [CLLocationManager new];
  w.manager.desiredAccuracy = kCLLocationAccuracyHundredMeters;
  w.manager.delegate = w;
  [w look];
  return NULL;
}

NAPI_MODULE_INIT() {
  napi_value f;
  napi_create_function(env, "state", NAPI_AUTO_LENGTH, state, NULL, &f);
  napi_set_named_property(env, exports, "state", f);
  napi_create_function(env, "find", NAPI_AUTO_LENGTH, find, NULL, &f);
  napi_set_named_property(env, exports, "find", f);
  return exports;
}
