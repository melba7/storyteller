// LOFI-FORK: "Information" on a book's page (see docs/POLISH-DESIGN.md, FORK.md).
import { View } from "react-native"

import { SectionHeader } from "@/apple-look/SectionHeader"
import { SPACE } from "@/apple-look/look"
import { type BookWithRelations } from "@/database/books"
import { usePageFrame } from "@/podcasts/usePageFrame"

import { InfoColumns } from "./InfoColumns"
import { PageLinks } from "./PageLinks"
import { infoRows } from "./bookPage"

/** What else is known of the book, over the page's whole width, or the half's. */
export function BookInformation({ book }: { book: BookWithRelations }) {
  const { left, right } = usePageFrame()
  const facts = infoRows(book)
  return (
    <View
      style={{
        paddingLeft: left,
        paddingRight: right,
        paddingTop: facts.length > 0 ? SPACE.underCard : 0,
        paddingBottom: SPACE.shelves,
        gap: SPACE.underHeading,
      }}
    >
      {facts.length > 0 ? (
        <>
          <SectionHeader title="Information" />
          <InfoColumns
            facts={facts.map(({ label, value, links }) => ({
              label,
              value,
              ...(links
                ? {
                    around: (fact) => (
                      <PageLinks
                        links={links}
                        label={`Open ${label.toLowerCase()}`}
                      >
                        {fact}
                      </PageLinks>
                    ),
                  }
                : {}),
            }))}
          />
        </>
      ) : null}
    </View>
  )
}
