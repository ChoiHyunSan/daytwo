# Changelog

## [1.1.0](https://github.com/ChoiHyunSan/daytwo/compare/v1.0.0...v1.1.0) (2026-12-12)


### Features

* **api:** integrate daytwo-api with Google OIDC, SecureStore, and remote repository sync ([a6601aa](https://github.com/ChoiHyunSan/daytwo/commit/a6601aa5ff4774a8c01ef26395458aa66775ed8c))
* **avatar:** integrate official DayTwo 11-category wardrobe assets and 4 backgrounds ([2320c06](https://github.com/ChoiHyunSan/daytwo/commit/2320c06b10fe71a8f2c83cb275891233b8f6f6ee))
* build the reference-led couple diary app ([9fb5150](https://github.com/ChoiHyunSan/daytwo/commit/9fb5150a0bd614278bbd2f8e1bb9173530d9b369))
* **daylog:** align home feed card, add sliding gallery transition, and remove title and mood ([b3cc6f1](https://github.com/ChoiHyunSan/daytwo/commit/b3cc6f1292053f29ef454cb73f5a1cb4efc78554))
* **home:** add space UFO background layer and studio avatar masking ([b82d495](https://github.com/ChoiHyunSan/daytwo/commit/b82d495e4df4b5b394ece12bbf5578d72662a043))
* **home:** add widget long-press reorder and home feed photo swipe ([b60b780](https://github.com/ChoiHyunSan/daytwo/commit/b60b7807dc26b80126551f13d205a76588340fce))
* **home:** align DayTwo UI, widgets, calendar, and daylog with Figma v4 ([e59da98](https://github.com/ChoiHyunSan/daytwo/commit/e59da9876af778d6d4a3e0e6533440a484b4a466))
* **layout:** add native back handling, haptics, calendar gestures, and focus polish ([40e7799](https://github.com/ChoiHyunSan/daytwo/commit/40e7799d73c34b0de639906933c54cb1e3fa8731))
* **layout:** adopt Figma v5 memo tab, profile popover, and UI fixes ([0eaf8c9](https://github.com/ChoiHyunSan/daytwo/commit/0eaf8c9df7f74f3606053cbad53593e90cffd90c))
* rebuild DayTwo couple journal app and demo tooling ([921c2a7](https://github.com/ChoiHyunSan/daytwo/commit/921c2a7be8c6bc6eaa2a27d6acc0c3a727dfa578))
* **ui:** apply library-6 calendar compressed sheet, 3:4 photo framing, and memo keyboard retention ([c969663](https://github.com/ChoiHyunSan/daytwo/commit/c9696637b94c8884e84b7ccfa07bc4af0abf1c7a))
* **ui:** reorganize couple-journal domains and polish widgets, memo editor, calendar, and daylog ([2810c4a](https://github.com/ChoiHyunSan/daytwo/commit/2810c4a1f134435b22bd701db1ff8d4f72f6ddd0))
* **ux:** add pull-to-refresh and Daylog gallery swipe navigation ([77d484e](https://github.com/ChoiHyunSan/daytwo/commit/77d484e6043f98fd01c0cc6a3372f59026753b8f))
* **ux:** upgrade pull-to-refresh with elastic physical pull and spring return ([44ced80](https://github.com/ChoiHyunSan/daytwo/commit/44ced80c4719e7dc68da774d44dcee61aba70ea6))


### Bug Fixes

* **android:** switch PullToRefresh and Daylog swipe to native gesture-handler ([d0a7c6d](https://github.com/ChoiHyunSan/daytwo/commit/d0a7c6da25c3036eb9d51c6baaaabd3707a2dfd3))
* **assets:** improve Drive sync rate-limit backoff and interrupted upload resume ([b247e70](https://github.com/ChoiHyunSan/daytwo/commit/b247e70f7dcb38434a2f0256fb5f100581d0e8cc))
* **avatar:** display all 11 wardrobe categories in two fixed rows ([9bcf9a9](https://github.com/ChoiHyunSan/daytwo/commit/9bcf9a908951d9468074e67e10d2228160f99be3))
* **daylog:** remove fullscreen photo tap modal while keeping pinch zoom ([3c9d5c8](https://github.com/ChoiHyunSan/daytwo/commit/3c9d5c8281d1f65c898dee424f39968ab770247a))
* **layout:** prevent Android auto-height sheets from collapsing ([6c46783](https://github.com/ChoiHyunSan/daytwo/commit/6c467838f0406e84a67f63900110d311eb477a6f))
* **memo:** prevent star button overlap across widget states ([d7dab2b](https://github.com/ChoiHyunSan/daytwo/commit/d7dab2b358bce94e68cb655eeee293c19c942cd9))
* **ui:** unify compressed calendar dots, remove drag haptic, and shrink category add button ([04b4023](https://github.com/ChoiHyunSan/daytwo/commit/04b4023d277ae0f4f63a259ce1767769e8c64458))
* **ux:** prevent pull-to-refresh touch cancellation and remove refresh haptics ([f46a09b](https://github.com/ChoiHyunSan/daytwo/commit/f46a09bf74f0f6029cecedc2d06ce812483b3c91))
* **ux:** remove haptic feedback on active bottom tab re-tap ([5b2a744](https://github.com/ChoiHyunSan/daytwo/commit/5b2a74454690a4d451dc6f1cc8cc1edead32394f))


### Performance Improvements

* **build:** strip demo media from production bundle and align demo signing ([10f919b](https://github.com/ChoiHyunSan/daytwo/commit/10f919b535b4c37a06c2d9f0fff65a6a4a586b88))
