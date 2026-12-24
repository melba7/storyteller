import Foundation

/// A tiny ad net with random numbers, as the Mac writes one, and what the Mac's Python says of a few
/// made-up lines. Made once with `teach_net_model.py`; nothing private is in it.
enum AdNetFixture {
  static let feeds = ["https://example.com/a.xml", "https://example.com/rivers.xml"]
  static let length = 143.0

  static let lines: [(start: Double, text: String)] = [
    (0.0, "Welcome to the show."),
    (6.0, "Today we talk about rivers."),
    (12.5, "The show is brought to you by Example Mattress."),
    (19.0, "Go to example.com/show, code SHOW for 20 percent off."),
    (26.0, "And we’re back."),
    (28.5, "Rivers, rivers and a river…"),
    (40.0, "Café talk about the rivers"),
    (41.0, "you?"),
    (60.0, "The river is a river."),
    (130.5, "The show is off."),
    (140.0, "Go go go"),
  ]

  /// The scores for an episode of the second show whose length is known.
  static let scores: [[Float]] = [
    [0.2671, 0.0115, 2.6006, -1.7647, -1.1885, 3.6383, 7.0224],
    [-0.4190, -4.6538, -4.1125, -4.6383, 1.9028, 3.2644, -0.9568],
    [2.7981, -6.0684, -8.6104, -2.6688, -1.4592, 2.4834, -2.8330],
    [1.7965, 0.0386, -2.3988, -1.2520, 1.4437, -3.5225, -1.8467],
    [-3.0730, -1.2330, 5.4419, 0.0272, -6.0963, 3.0105, 1.5911],
    [-1.5144, -2.4267, 5.6105, -1.1227, -2.7437, 5.8218, 3.3216],
    [-2.7416, -4.5308, -2.9922, -0.1662, 2.2098, -2.3297, 1.9050],
    [0.1669, -1.3173, -1.1883, -0.3062, -2.0452, -2.2457, 4.4694],
    [-0.2739, -2.9082, 1.2246, 1.6044, -0.4237, 2.4250, -1.6374],
    [-0.4987, -1.8856, -2.8915, 0.5237, -0.5986, -0.6034, -0.9520],
    [-1.7355, -0.6084, 1.3004, 0.0926, -0.0473, 2.0522, 1.1626],
  ]

  /// The scores for the same lines of a show the net does not know, with no length.
  static let scoresOfAnotherShow: [[Float]] = [
    [0.3785, -0.8776, 3.2557, -2.3878, -2.3028, 2.8951, 6.5752],
    [-0.3176, -4.8479, -4.0499, -5.0269, 1.6177, 2.9054, -1.3192],
    [2.9395, -6.4579, -8.3570, -3.1089, -1.8870, 2.0534, -3.0471],
    [1.8946, 0.0906, -2.3958, -1.4302, 1.5051, -3.6171, -1.8504],
    [-3.2234, -1.5462, 5.7140, -0.1336, -6.5941, 2.8388, 1.5452],
    [-1.3808, -2.3536, 5.7063, -1.2437, -2.7628, 5.7285, 3.2222],
    [-2.8371, -4.9701, -2.7509, -0.3362, 1.6514, -2.6396, 1.7754],
    [0.2954, -1.4455, -0.9839, -0.6174, -2.2005, -2.3779, 4.3880],
    [-0.3807, -3.2084, 1.5127, 1.4194, -0.8749, 2.4398, -1.8838],
    [-0.7413, -2.2716, -2.6426, 0.4358, -1.0768, -0.4454, -1.1724],
    [-2.0553, -0.7719, 1.3058, 0.2034, -0.2388, 2.2911, 1.1614],
  ]

  static let file = """
    QURORVQgMQpVBwAAeyJsaW5lIjo4LCJzaG93IjoyLCJzaG93cyI6WyJodHRwczovL2V4YW1wbGUuY29tL2EueG1sIiwiaHR0cHM6Ly9leGFtcGxlLmNv
    bS9yaXZlcnMueG1sIl0sInNvcnQiOiJ3b3JkcyIsInNwYW5zIjp7ImJpYXMiOi0xLjUsImVkZ2UiOjAuODUsImVudGVyIjowLjAsImxlYXZlIjoxLjAs
    InN1cmUiOjAuODV9LCJzdGVwcyI6WzEsMl0sInRhYmxlcyI6W3siYXQiOjAsImNvbHVtbnMiOjEsImtpbmQiOiJ1MzIiLCJuYW1lIjoibGlzdCIsInJv
    d3MiOjYzfSx7ImF0IjoyNTIsImNvbHVtbnMiOjYsImtpbmQiOiJpOCIsIm5hbWUiOiJ3b3JkcyIsInJvd3MiOjYzfSx7ImF0Ijo4ODIsImNvbHVtbnMi
    OjcsImtpbmQiOiJpOCIsIm5hbWUiOiJzYXlzIiwicm93cyI6NjN9LHsiYXQiOjE1NzUsImNvbHVtbnMiOjIsImtpbmQiOiJmMTYiLCJuYW1lIjoic2hv
    d3MiLCJyb3dzIjozfSx7ImF0IjoxNTg3LCJjb2x1bW5zIjo3LCJraW5kIjoiZjE2IiwibmFtZSI6ImFyb3VuZCIsInJvd3MiOjM1fSx7ImF0IjoyMDc3
    LCJjb2x1bW5zIjo3LCJraW5kIjoiZjE2IiwibmFtZSI6ImFyb3VuZC5hZGQiLCJyb3dzIjoxfSx7ImF0IjoyMDkxLCJjb2x1bW5zIjo4LCJraW5kIjoi
    ZjE2IiwibmFtZSI6ImxpZnQiLCJyb3dzIjoyOX0seyJhdCI6MjU1NSwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJsaWZ0LmFkZCIsInJv
    d3MiOjF9LHsiYXQiOjI1NzEsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoic3RlcDAuZ2FpbiIsInJvd3MiOjF9LHsiYXQiOjI1ODcsImNv
    bHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoic3RlcDAuc2hpZnQiLCJyb3dzIjoxfSx7ImF0IjoyNjAzLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2
    IiwibmFtZSI6InN0ZXAwLm5lYXIiLCJyb3dzIjoyNH0seyJhdCI6Mjk4NywiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMC5uZWFy
    LmFkZCIsInJvd3MiOjF9LHsiYXQiOjMwMDMsImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoic3RlcDAubWl4Iiwicm93cyI6OH0seyJhdCI6
    MzEzMSwiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMC5taXguYWRkIiwicm93cyI6MX0seyJhdCI6MzE0NywiY29sdW1ucyI6OCwi
    a2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMS5nYWluIiwicm93cyI6MX0seyJhdCI6MzE2MywiY29sdW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJz
    dGVwMS5zaGlmdCIsInJvd3MiOjF9LHsiYXQiOjMxNzksImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoic3RlcDEubmVhciIsInJvd3MiOjI0
    fSx7ImF0IjozNTYzLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6InN0ZXAxLm5lYXIuYWRkIiwicm93cyI6MX0seyJhdCI6MzU3OSwiY29s
    dW1ucyI6OCwia2luZCI6ImYxNiIsIm5hbWUiOiJzdGVwMS5taXgiLCJyb3dzIjo4fSx7ImF0IjozNzA3LCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2Iiwi
    bmFtZSI6InN0ZXAxLm1peC5hZGQiLCJyb3dzIjoxfSx7ImF0IjozNzIzLCJjb2x1bW5zIjo4LCJraW5kIjoiZjE2IiwibmFtZSI6Imxhc3QuZ2FpbiIs
    InJvd3MiOjF9LHsiYXQiOjM3MzksImNvbHVtbnMiOjgsImtpbmQiOiJmMTYiLCJuYW1lIjoibGFzdC5zaGlmdCIsInJvd3MiOjF9LHsiYXQiOjM3NTUs
    ImNvbHVtbnMiOjcsImtpbmQiOiJmMTYiLCJuYW1lIjoib3V0Iiwicm93cyI6OH0seyJhdCI6Mzg2NywiY29sdW1ucyI6Nywia2luZCI6ImYxNiIsIm5h
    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
    KyqiNhKwPShkuBAzs7MwtnC4QDRItZ85c7ZYqMm29qguNMAwTa4zsimvvTR4sZ62lTGYr7m6NDXBNoei1bXFrWq4rbl+LhgvPbOMNp2tl7WuteQx1Lqx
    N1czibqqNZeooy3Dqtqx8DnDtagvo7QIrCyuoTcONZgw/CzysS0wQzcpuPmnsDlTNRCiTR4yKjMxIzZEJqQ1oLgMtwSl3LLXtRm7FyrwseIrtjR0sUKr
    +y4usQo0wzTDNYozxjYwtok1mbRrN063hrRxOZQ2GLDjo/U7QTQXtLc0AzFeKmC1vzdnO5ewkzYjNnqkQ7acKTopkjTbrRElfbBJsY41gjhNsgS5wjDP
    Oxw1uDlTIyA3tTaVuG42abOZsXo0RDtfsBc5ybC3KCOyU6DUrEG6ILEgpkQ26TTZtgu3QqdisTu2BTVDsnk69TU7uz20kjkgtjc49DggtLC1VK8StZcr
    tTrLLN0meKGmtFQ3HTPvtT8yeS1bH5i5QrV8t94vlitItT6uw7Yntxu0ATadNZw3M7brMUgzHTxqsq0sCDjTMXg6dzNZt5K5nK2hNw405LBYuheyDjA5
    uIswyTDKuc6uwazyNE60HSJcMpS0GbcIqLCprbKqNceo07ZrtCK1Ha8BJyw1HqwrNPa4ebQju800CLQpMvs5gjf+IzaoBzBirEkxE7EuraQryTC4scAx
    uC4ILG0sRTFBqDsqjzHuMbMx5DE4puyxMiwBrdqw8ayWMGgxUq3spq+w+KvJKySx2yByqG+xgTDRLcIury6tL8uv3rDVq4csOq3ErFioCS6DMduvJbEN
    rnWssCuUqqYw8Sy6MfUrgZgeohQtezE6KuYwN69psdawxjH6H3gwCDAFq7AiF66Qr5AwLLAmqEOtDy+tL+4x9bAcMeeuOazTsMMgsau9sVew3KZ6sVqu
    aictMNUu5LDBMTAwuivgMBIxnSn7r46wYKfamKGxeq5qrwStuCifr4muDDC0rk0sLy40LXMttDDQrRGsnTGOKv+sqTH1sKKrxLDzrVidljBZrwKwWKyY
    sGyuQrB3LWuVkKrDMQKusy7EJKCg6a0aLtkx5zBlqC0xR68rrZypk64eMfwwtTHnLWwntDDorbSs3DAqKUExciRVLCyudyyBrLQxg6saLm8oOjBGLpev
    t7Fenverlq2YLLuuIK5lrVexOC0mpn6oQTHcqH4u0CnnLRUs4a91JNEu3zHAHlogTi3yrGosvDGhsB+lGK+urQKqyy+oLfiwnLBNscMg1SNusTGm9Ki2
    qX2vzKuCsW6kDq9gsVsxFC+4KQMvxbAAPAA8ADwAPAA8ADwAPAA8AAAAAAAAAAAAAAAAAAAAANyuMiTIpN8xo6pDL+MqorFmqSMsNyPxrCsn2axIrksr
    BClisf4wLLL1sPcxxyxMqV4tX6xeLP0tCaXqsUEy1KnnMQOqTqMCMOgpLzFVq3MxLLCEL/cxAhlSLWwqr6W/LTcyJKx/sRUy/TBEKwiyn7FnMgEslzAR
    rgkt0i5pscCgMq7ZowEuczKJMQ6dXioXodkw/i5SrLaq66M2MXwtXCexLc+rKCrAMMkx9DDTsSoyN6tHMYaxzbE2sAWdnJ2zsOwqcy8/saouAC+ZsXkw
    JS8eMXKw16++LSYkS6yUKEOv9rDbF7UqEjKxL6YtiTDHMWAg3KwQrSsyfixQKPYpCy0RsOCxuquGsIimeyvsqNWxIrDgGZovNLChsJSuPTLHLqKuzCzF
    MZMvLTIGsW0wI7LILRSsjq+8qW8yFS5YsNOwNrCuJQktUaqIsXqq8i5jMairyzD5q7oxyTFcsV6cSKkYr4ouSR7SMaoqTqY4pp2meK6YL6ixBaAcMkgx
    ES+/pp2wEyGMMCswB7LdMWktOrIvqfCx0rPZtHu0IzHjtCMyT7PoM/Cw67SetQ+10DGONC4pYTR3taOgpLU/NRI07LAPtVIcai0ENHMy4TMBMMwwQK0t
    JMY0DTSjtLOvfTFQsEo0NDVOrHKw2bTPs4Syoa1bq5G1uzCdLIAvjbI0MnY1ZSwFMYSq+zR3MlWytzSzpuUjWSYdKeywJzTSNE2ySrUAPAA8ADwAPAA8
    ADwAPAA8AAAAAAAAAAAAAAAAAAAAAC+pOjHfMTSuXLCmKTgwFKxqrLExM6vxLDcoPzKUsYKwp6yGLxQiVTEusGmxMyZQMUGxoatGpQ+yu64FqZIjuKzA
    sTqxubBar/OuXq8zr62wBLGiIF0xpDGhnT6lOKwdp8ux865NKvQsBy2OrjAwQ67bMDuwsy3qKYWo7aMwMKGwPa6AsLkq7KDpKzMtpzFpKqYwnjGiLaCx
    K6nEqdop76iIrruwKTCfMZ0u2KlcMkAxyqbHLs0kdifQsGSxXzBRDQOwkawJqHewADBjr9ywtrA/MhUqdp9aK4IvHK9PsHws0C00rUoq3bEKsZCgV602
    MfqpgTGBMqOvCC9pqrAkOi5OMJWw3i1ZMt4rTjCJrSkw9Ck+oCiu4DC6LSKxNi2YI2EpNTGCpdEsrK7vL5kueTBXsu6qCbA/oH0rbLCpMMmb+y6PqGYm
    oqQDL3cf554XqU+yorEIqIgknC+wqNqw37F4HtopF6XvLlWpli08r3MohS27rd+srbEMra8pBCkXrVWvIa4zrwyvfyhcLtcuhzKaNMgvJS3RMV0wrjFb
    tCKw/LHqNCU0TzQOs240xbIXsMU00qyhMdcwCDPhMi01aixWrYAwUzGNMK+pWjFjMDuzeDJWLtawvLBxMPcxdDAyslCx9q/7rGgvEbEKLoWo2qzKNGQf
    BTNymfe0HrF9teO0aKayNEYtfTOYMPAsfK51q8KeGKZbsD2ucjRTMkMt17MAPAA8ADwAPAA8ADwAPAA8AAAAAAAAAAAAAAAAAAAAACizVDRXtS01HzV7
    M3q1KjGXMh40NzDaLKOy1iTXmR2zjjS+rmGqqzC9saqkoqDEp0U0eC3JJzK1NK/MtLstdy7IsVyvK7Trs9Cy3i+wMO8uXDUrNECyCbQfNbspgLUbmB+y
    gTLaLg4l1LGMMjqzLbMlsggmfa1+tOyy1bPYLA==
    """
}
