// LOFI-FORK: what Books says while there is not a single book (see FORK.md).
import { useRouter } from "expo-router"
import { LibraryBig } from "lucide-react-native"

import { ACCOUNT_SERVER_HREF } from "@/apple-look/settings/places"
import { pushOnce } from "@/modules/podcasts/routes"
import { useListServersQuery } from "@/store/localApi"

import { noBooksLine } from "./noBooks"

/** The words of a page without a single book, and the way to its books. */
export function useNoBooks(importing: "Library" | "the menu above") {
  const router = useRouter()
  const { data: servers } = useListServersQuery()
  const connected = !!servers?.length
  const words = {
    icon: LibraryBig,
    title: "No Books Yet",
    body: noBooksLine(connected, importing),
  }
  if (connected) return words
  const action = {
    label: "Connect a Server",
    onPress: () => pushOnce(router, ACCOUNT_SERVER_HREF),
  }
  return { ...words, action }
}
