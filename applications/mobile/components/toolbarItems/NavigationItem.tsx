import { router } from "expo-router"
import { TableOfContentsIcon } from "lucide-react-native"

import { getLastNavigationMenuTab } from "@/components/toolbarItems/navigation/navigationMenuSessionState"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { pushOnce } from "@/modules/podcasts/routes"
import { useAppSelector } from "@/store/appState"
import {
  getCurrentlyPlayingBookUuid,
  getCurrentlyPlayingFormat,
} from "@/store/selectors/bookshelfSelectors"

interface Props {
  mode: "text" | "audio"
  /** Colour class for the icon. */
  iconClassName?: string
}

export function NavigationItem({
  mode,
  iconClassName = "text-foreground",
}: Props) {
  const bookUuid = useAppSelector(getCurrentlyPlayingBookUuid)
  const format = useAppSelector(getCurrentlyPlayingFormat) ?? "readaloud"

  const openNavigationMenu = () => {
    if (!bookUuid) return

    const last = getLastNavigationMenuTab()
    const tab = last === "search" && format === "audiobook" ? "toc" : last

    pushOnce(router, {
      pathname: `/navigation-menu/${tab}`,
      params: { uuid: bookUuid, format, mode },
    })
  }

  return (
    <Button
      accessibilityLabel="Open navigation menu"
      variant="ghost"
      size="icon"
      className="h-10 w-9 rounded-full sm:w-10"
      disabled={!bookUuid}
      onPress={openNavigationMenu}
    >
      <Icon as={TableOfContentsIcon} size={24} className={iconClassName} />
    </Button>
  )
}
