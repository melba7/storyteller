// LOFI-FORK: the way from the account sheet to a page of the app (see FORK.md).
import { useNavigation, useRouter } from "expo-router"

import { pushOnce } from "@/modules/podcasts/routes"

/** Puts the whole sheet away, however deep one is in it, and opens a page under it. */
export function useLeaveSheet() {
  const router = useRouter()
  const navigation = useNavigation()
  return (href: Parameters<typeof router.push>[0]) => {
    navigation.getParent()?.goBack()
    pushOnce(router, href as string)
  }
}
