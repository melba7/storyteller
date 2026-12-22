const gap = 12
const minThumbnailWidth = 150

export function calculateBookGridLayout(
  widthOutsideSafeArea: number,
  pageSide = 20,
) {
  const horizontalPadding = pageSide * 2
  const numColumns = Math.max(
    1,
    Math.floor(
      (widthOutsideSafeArea - horizontalPadding + gap) /
        (minThumbnailWidth + gap),
    ),
  )

  const thumbnailWidth = Math.floor(
    (widthOutsideSafeArea - horizontalPadding - (numColumns - 1) * gap) /
      numColumns,
  )

  return { numColumns, thumbnailWidth }
}
