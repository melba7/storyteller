// LOFI-FORK: the two parts of React Native that lostTouch.ts uses. React Native gives this entry no
// types.
declare module "react-native/react-private-interface" {
  const reactNative: {
    dispatchNativeEvent: (
      view: EventTarget,
      type: string,
      nativeEvent: object,
    ) => void
    RawEventEmitter: {
      addListener: (
        type: string,
        listener: (event: { eventName: string; nativeEvent: object }) => void,
      ) => void
    }
  }
  export default reactNative
}
