// LOFI-FORK: the switch to Claude in "Ask anything", and where Mo's key goes in (see FORK.md).
import AsyncStorage from "@react-native-async-storage/async-storage"
import { Cloud } from "lucide-react-native"
import { useEffect, useState } from "react"
import { Pressable, View } from "react-native"

import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { Input } from "@/components/ui/input"
import { Text } from "@/components/ui/text"

import { claudeKey, keepClaudeKey } from "./askClaude"

/** Whether Claude answers is kept for the next time the sheet opens. */
const ON = "ask.claudeOn"

/**
 * The key, if Claude answers now, and what the sheet needs to show the switch and the key's
 * field. `asking` opens the field (no key yet, or Claude did not accept it).
 */
export function useClaude() {
  const [key, setKey] = useState<string | null>(null)
  const [on, setOn] = useState(false)
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    void Promise.all([claudeKey(), AsyncStorage.getItem(ON)])
      .then(([kept, wanted]) => {
        setKey(kept)
        setOn(kept !== null && wanted === "1")
      })
      .catch(() => {})
  }, [])
  const turn = (next: boolean) => {
    setOn(next)
    void AsyncStorage.setItem(ON, next ? "1" : "0").catch(() => {})
  }
  return {
    key: on ? key : null,
    on,
    asking,
    toggle: () => {
      if (on) turn(false)
      else if (key === null) setAsking(true)
      else turn(true)
    },
    askKey: () => {
      setAsking(true)
    },
    cancel: () => {
      setAsking(false)
    },
    save: (typed: string) => {
      const next = typed.trim()
      if (next === "") return
      void keepClaudeKey(next).then(() => {
        setKey(next)
        setAsking(false)
        turn(true)
      })
    },
    forget: () => {
      void keepClaudeKey(null).then(() => {
        setKey(null)
        turn(false)
      })
    },
  }
}

/** The pill beside "No spoilers": Claude online, or the iPhone offline. */
export function ClaudeSwitch({
  on,
  onPress,
}: {
  on: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel="Ask Claude online"
      accessibilityHint={
        on
          ? "Claude answers online. Each question costs a few cents."
          : "Your iPhone answers offline."
      }
      className={
        on
          ? "bg-primary flex-row items-center gap-1.5 self-start rounded-full px-3 py-1.5"
          : "bg-muted flex-row items-center gap-1.5 self-start rounded-full px-3 py-1.5"
      }
      onPress={onPress}
    >
      <Icon
        as={Cloud}
        size={14}
        className={on ? "text-primary-foreground" : "text-muted-foreground"}
      />
      <Text
        variant="pill"
        className={on ? "text-primary-foreground" : "text-muted-foreground"}
      >
        {on ? "Claude" : "iPhone"}
      </Text>
    </Pressable>
  )
}

/** Where the key is pasted. It stays in the iPhone's keychain and goes only to Claude. */
export function ClaudeKeyField({
  onSave,
  onCancel,
}: {
  onSave: (key: string) => void
  onCancel: () => void
}) {
  const [typed, setTyped] = useState("")
  return (
    <View className="bg-muted gap-2 rounded-2xl p-3">
      <Text variant="rowTitle">Ask Claude online</Text>
      <Text variant="caption" className="text-muted-foreground">
        Paste a Claude API key from platform.claude.com (Settings, API keys). It
        is kept in this iPhone’s keychain. Each question costs a few cents on
        that account, and the passages it is asked about are sent to Claude.
      </Text>
      <Input
        className="w-auto"
        accessibilityLabel="Claude API key"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        value={typed}
        onChangeText={setTyped}
        onSubmitEditing={() => {
          onSave(typed)
        }}
        placeholder="sk-ant-…"
        returnKeyType="done"
      />
      <View className="flex-row justify-end gap-2">
        <Button variant="ghost" onPress={onCancel}>
          <Text variant="rowTitle" className="text-muted-foreground">
            Cancel
          </Text>
        </Button>
        <Button
          variant="ghost"
          disabled={typed.trim() === ""}
          onPress={() => {
            onSave(typed)
          }}
        >
          <Text variant="rowTitle" className="text-primary">
            Save
          </Text>
        </Button>
      </View>
    </View>
  )
}
