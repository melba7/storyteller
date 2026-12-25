// LOFI-FORK: the page that connects a Storyteller server, by its address or its QR code (see
// FORK.md).
import { CameraView } from "expo-camera"
import { useNavigation, useRouter } from "expo-router"
import { QrCode, X } from "lucide-react-native"
import { useState } from "react"
import { View } from "react-native"

import { GroupedSection } from "@/apple-look/GroupedList"
import { LoginButton } from "@/components/LoginButton"

import { FieldRow } from "./FieldRow"
import { SettingsPage } from "./SettingsPage"
import { SignInPill } from "./SignInButtons"
import { ActionRow, Problem } from "./rows"
import { useScanSignIn } from "./useScanSignIn"

/** iOS ends a line after a slash. The sign without a width after it keeps an address in one piece. */
const whole = (address: string) => address.replaceAll("/", "/\u2060")

export function AddServerPage() {
  const router = useRouter()
  const navigation = useNavigation()
  const [url, setUrl] = useState("")
  const [problem, setProblem] = useState<string | null>(null)
  // A slow server may answer when one has gone back already: then another page would close.
  const goBack = () => {
    if (navigation.isFocused()) router.back()
  }
  const scan = useScanSignIn(goBack)
  return (
    <SettingsPage title="Add Server" form>
      <GroupedSection
        title="Address"
        footer={`Of your Storyteller server, such as ${whole("http://192.168.1.12:8001")} or ${whole("https://yourdomain.com")}.`}
      >
        <FieldRow
          label="Server URL"
          placeholder="https://"
          value={url}
          problem={problem}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
          textContentType="URL"
          onChangeText={(text) => {
            setUrl(text)
            setProblem(null)
          }}
        />
      </GroupedSection>
      <View className="pt-6">
        <LoginButton
          serverUrl={url}
          as={SignInPill}
          onError={setProblem}
          onDone={goBack}
        />
      </View>
      <GroupedSection
        title="Or with a QR Code"
        footer={
          scan.problem ? (
            <Problem>{scan.problem}</Problem>
          ) : (
            `Your server shows it at ${whole("https://yourdomain.com/device/start")}.`
          )
        }
      >
        {scan.scanning === "closed" ? (
          <ActionRow
            title="Scan QR Code"
            label="Add server with QR code"
            symbol={{ name: "qrcode.viewfinder", fallback: QrCode }}
            onPress={() => void scan.open()}
          />
        ) : (
          <>
            <CameraView
              style={{ height: 300 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={
                scan.scanning === "looking"
                  ? (code) => void scan.read(code)
                  : undefined
              }
            />
            <ActionRow
              title={
                scan.scanning === "looking" ? "Close Scanner" : "Signing In"
              }
              label="Close QR scanner"
              symbol={{ name: "xmark", fallback: X }}
              busy={scan.scanning === "signing in"}
              onPress={scan.close}
            />
          </>
        )}
      </GroupedSection>
    </SettingsPage>
  )
}
