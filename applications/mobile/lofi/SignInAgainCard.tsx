// LOFI-FORK: says on Books' Home that a server no longer takes the phone's login (see FORK.md).
import { useRouter } from "expo-router"
import { View } from "react-native"

import { SmallPill } from "@/apple-look/Buttons"
import { useCardRoom } from "@/apple-look/books/useCardRoom"
import { RADIUS, SPACE } from "@/apple-look/look"
import { ACCOUNT_SERVER_HREF } from "@/apple-look/settings/places"
import { Text } from "@/components/ui/text"
import { pushOnce } from "@/modules/podcasts/routes"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { useRefusedServers } from "./refusedServers"

/** A quiet card, as wide as the Continue card under it. */
export function SignInAgainCard() {
  const router = useRouter()
  const { left } = usePageFrame()
  const { room, half } = useCardRoom()
  if (!useRefusedServers().length) return null

  return (
    <View
      className="bg-secondary gap-3"
      style={{
        marginLeft: left,
        width: half ?? room,
        padding: SPACE.insideCard,
        borderRadius: RADIUS.card,
        borderCurve: "continuous",
      }}
    >
      <View className="gap-0.5">
        <Text variant="cardTitle">Sign In to Your Book Server Again</Text>
        <Text variant="second" className="text-muted-foreground">
          It no longer knows this phone. Covers, new books and your places wait
          until you do.
        </Text>
      </View>
      <SmallPill
        label="Sign In"
        accessibilityLabel="Sign in"
        onPress={() => {
          pushOnce(router, ACCOUNT_SERVER_HREF)
        }}
      />
    </View>
  )
}
