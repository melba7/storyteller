// LOFI-FORK: says on Books home that a server no longer takes the phone's login (see FORK.md).
import { useRouter } from "expo-router"
import { View } from "react-native"

import { PillButton } from "@/apple-look/PillButton"
import { Text } from "@/components/ui/text"
import { pushOnce } from "@/modules/podcasts/routes"

import { useRefusedServers } from "./refusedServers"

export function SignInAgainCard() {
  const router = useRouter()
  if (!useRefusedServers().length) return null

  return (
    <View className="bg-secondary mx-safe-or-4 plus:mx-safe-or-5 gap-4 rounded-2xl p-4">
      <View className="gap-1">
        <Text className="font-semibold">Sign in to your book server again</Text>
        <Text>
          It no longer accepts this phone’s sign-in. Until you sign in again,
          covers, new books and your places stay behind.
        </Text>
      </View>
      <PillButton
        label="Sign in"
        tone="filled"
        accessibilityLabel="Sign in"
        onPress={() => {
          pushOnce(router, "/settings")
        }}
      />
    </View>
  )
}
