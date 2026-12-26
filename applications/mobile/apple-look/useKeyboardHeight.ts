// LOFI-FORK: the room that the keyboard takes (see docs/POLISH-DESIGN.md, FORK.md).
import { useEffect, useState } from "react"
import {
  KeyboardController,
  KeyboardEvents,
} from "react-native-keyboard-controller"

/** What the library knows. It holds the keyboard for shown until it is gone. */
const known = () =>
  KeyboardController.isVisible() ? KeyboardController.state().height : 0

/**
 * How high the keyboard stands, from the moment it begins to come or to go. The library's own
 * `useKeyboardState` says that it goes only when it is gone, so whatever made room for it stood
 * still while it went, and jumped afterwards.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(known)
  useEffect(() => {
    const gone = () => setHeight(0)
    const ears = [
      KeyboardEvents.addListener("keyboardWillShow", (event) =>
        setHeight(event.height),
      ),
      KeyboardEvents.addListener("keyboardWillHide", gone),
      // A page that came while the keyboard was already going hears only this.
      KeyboardEvents.addListener("keyboardDidHide", gone),
    ]
    setHeight(known())
    return () => ears.forEach((ear) => ear.remove())
  }, [])
  return height
}
