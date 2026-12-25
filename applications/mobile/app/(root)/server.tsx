import {
  type BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from "expo-camera"
import { useRouter } from "expo-router"
import { CameraIcon } from "lucide-react-native"
import { useRef, useState } from "react" // LOFI-FORK
import { Alert, View } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

import { GroupedRow, GroupedSection, groupedScreenClass } from "@/apple-look/GroupedList"
import { ToSheet } from "@/apple-look/settings/ToSheet" // LOFI-FORK
import { ACCOUNT_SERVER_HREF } from "@/apple-look/settings/places" // LOFI-FORK
import { signInWithDeviceCode } from "@/auth/deviceCodeLogin"
import { LoginButton } from "@/components/LoginButton"
import { ScreenBackButton } from "@/components/ScreenBackButton"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"
import { usesSystemHeader } from "@/lib/nativeChrome"
import { cn } from "@/lib/utils"
import { logger } from "@/logger"
import { useAppDispatch } from "@/store/appState"
import { localApi } from "@/store/localApi"

// LOFI-FORK: on iOS the servers have their place in the account sheet (apple-look/settings)
export default function ServerScreen() {
  return usesSystemHeader ? <ToSheet href={ACCOUNT_SERVER_HREF} /> : <ServerPage />
}

function ServerPage() {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const [permissions, requestPermission] = useCameraPermissions()
  const [url, setUrl] = useState("")
  const [isScannerOpen, setIsScannerOpen] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [scannerError, setScannerError] = useState<string | null>(null)
  // LOFI-FORK: set while a scanned code is handled, and the code that failed (see FORK.md)
  const handlingScan = useRef(false)
  const failedCode = useRef<string | null>(null)

  async function openScanner() {
    failedCode.current = null // LOFI-FORK
    setScannerError(null)

    if (!permissions?.granted) {
      const result = await requestPermission()
      if (!result.granted) {
        Alert.alert(
          "Camera permission needed",
          "Allow camera access to scan a QR code and sign in on this device.",
        )
        return
      }
    }

    setIsScannerOpen(true)
  }

  async function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (isScanning) {
      return
    }
    // LOFI-FORK: the camera reports one code in many frames, and state changes too late to stop them
    if (handlingScan.current || result.data === failedCode.current) return
    handlingScan.current = true

    try {
      setIsScanning(true)
      setScannerError(null)

      const scannedUrl = new URL(result.data)
      const scannedDeviceCode = scannedUrl.searchParams.get("device_code")
      if (!scannedDeviceCode) {
        throw new Error("QR code is missing a device_code")
      }

      const scannedServerUrl = new URL("/", scannedUrl.origin).toString()
      setUrl(scannedServerUrl)

      const session = await signInWithDeviceCode(
        scannedServerUrl,
        scannedDeviceCode,
      )

      dispatch(localApi.util.invalidateTags(["Servers"]))
      setIsScannerOpen(false)
      Alert.alert(
        "Signed in",
        `Connected to ${new URL(session.serverUrl).hostname}`,
      )
      router.replace("/settings")
      handlingScan.current = false // LOFI-FORK
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logger.error(`Failed to scan QR login: ${message}`)
      setScannerError(message)
      // LOFI-FORK: the camera still sees this code, which would fail again and again
      failedCode.current = result.data
      Alert.alert("QR sign-in failed", message, [
        {
          text: "OK", // LOFI-FORK: another code may be scanned after this
          onPress: () => {
            handlingScan.current = false
          },
        },
      ])
    } finally {
      setIsScanning(false)
    }
  }

  return (
    <KeyboardAwareScrollView
      className={groupedScreenClass}
      contentContainerClassName={cn(
        "items-stretch px-safe-or-4",
        !usesSystemHeader && "pt-safe",
      )}
      contentInsetAdjustmentBehavior={usesSystemHeader ? "automatic" : "never"}
      keyboardShouldPersistTaps="handled" // LOFI-FORK: Login takes the first tap after typing
      mode="layout" // LOFI-FORK: with these two the page stays below its title without a keyboard
      disableScrollOnKeyboardHide
    >
      {/* Contributes header options, it does not render a view. */}
      <ScreenBackButton fallback="/settings" />
      <View className="gap-4 pb-4">
        <GroupedSection
          title="Server url"
          footer="Enter the full URL for your Storyteller server instance, including the scheme (http:// or https://). This may look like a local IP address and port, such as http://192.168.1.12:8001, or a domain name, such as https://yourdomain.com."
        >
          <GroupedRow className="py-2">
            <Input
              accessibilityLabel="Server URL"
              maxFontSizeMultiplier={2}
              autoCapitalize="none"
              keyboardType="url"
              autoCorrect={false}
              returnKeyType="done"
              textContentType="URL"
              placeholder="https://" // LOFI-FORK: an empty grey bar did not look like a field
              value={url}
              onChangeText={setUrl}
            />
          </GroupedRow>
        </GroupedSection>
        <LoginButton serverUrl={url} />
        <Button
          accessibilityLabel="Add server with QR code"
          variant="ghost"
          size="flex"
          onPress={openScanner}
        >
          <Icon as={CameraIcon} size={20} className="text-primary" />
          <Text>Add server with QR</Text>
        </Button>
        {isScannerOpen && (
          <View className="gap-3">
            <Text className="text-muted-foreground text-[13px]">
              Scan the QR code from the Storyteller&rsquo;s
              http?s://your-server-url/device/start page.
            </Text>
            <View className="h-80 w-full overflow-hidden rounded-2xl">
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={isScanning ? undefined : handleBarcodeScanned}
              />
            </View>
            {scannerError && (
              <Input
                accessibilityLabel="QR scanner error"
                editable={false}
                multiline
                value={scannerError}
              />
            )}
            <Button
              accessibilityLabel="Close QR scanner"
              variant="secondary"
              size="flex"
              disabled={isScanning}
              onPress={() => {
                setIsScannerOpen(false)
                setScannerError(null)
              }}
            >
              <Text>{isScanning ? "Signing in..." : "Close scanner"}</Text>
            </Button>
          </View>
        )}
      </View>
    </KeyboardAwareScrollView>
  )
}
