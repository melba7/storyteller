// LOFI-FORK: signing in with the QR code of a server (see FORK.md). The same as upstream's page
// (app/(root)/server.tsx) does, for the account sheet.
import { type BarcodeScanningResult, useCameraPermissions } from "expo-camera"
import { useRef, useState } from "react"
import { Alert } from "react-native"

import { signInWithDeviceCode } from "@/auth/deviceCodeLogin"
import { logger } from "@/logger"
import { useAppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"

export type Scanning = "closed" | "looking" | "signing in"

/** `onDone` is called with the server's name once the phone is signed in. */
export function useScanSignIn(onDone: (hostname: string) => void) {
  const dispatch = useAppDispatch()
  const [permission, askPermission] = useCameraPermissions()
  const [scanning, setScanning] = useState<Scanning>("closed")
  const [problem, setProblem] = useState<string | null>(null)
  // The camera reports one code in many frames, and state changes too late to stop them.
  const handling = useRef(false)
  const failedCode = useRef<string | null>(null)

  async function open() {
    failedCode.current = null
    setProblem(null)
    if (!permission?.granted && !(await askPermission()).granted) {
      Alert.alert(
        "The Camera Isn’t Allowed",
        "Allow camera access in the iOS Settings to scan a QR code.",
      )
      return
    }
    setScanning("looking")
  }

  function close() {
    setScanning("closed")
    setProblem(null)
  }

  async function read({ data }: BarcodeScanningResult) {
    // A code that failed is not tried again while the camera still sees it.
    if (handling.current || data === failedCode.current) return
    handling.current = true
    setScanning("signing in")
    setProblem(null)
    try {
      const { origin, searchParams } = new URL(data)
      const deviceCode = searchParams.get("device_code")
      if (!deviceCode) throw new Error("This is not a sign-in code.")
      const { serverUrl } = await signInWithDeviceCode(
        new URL("/", origin).toString(),
        deviceCode,
      )
      dispatch(localApi.util.invalidateTags(["Servers"]))
      setScanning("closed")
      onDone(new URL(serverUrl).hostname)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logger.error(`Failed to scan QR login: ${message}`)
      failedCode.current = data
      setProblem(message)
      setScanning("looking")
    } finally {
      handling.current = false
    }
  }

  return { scanning, problem, open, close, read }
}
