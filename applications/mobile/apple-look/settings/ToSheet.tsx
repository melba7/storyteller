// LOFI-FORK: leads from an address of the original app to the account sheet (see FORK.md).
import { useRouter } from "expo-router"
import { useEffect } from "react"
import { View } from "react-native"

import { NEW_HREF, pushOnce } from "@/modules/podcasts/routes"

/**
 * Stands where one of the original's settings pages was. It takes itself away and opens the page of
 * the account sheet over the page one came from.
 */
export function ToSheet({ href }: { href: string }) {
  const router = useRouter()
  useEffect(() => {
    if (router.canGoBack()) router.back()
    else router.replace(NEW_HREF)
    pushOnce(router, href)
  }, [href, router])
  return <View className="bg-background flex-1" />
}
