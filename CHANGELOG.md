# Changelog

## [3.6.1](https://github.com/sinemacula/.github/compare/v3.6.0...v3.6.1) (2027-01-02)


### Bug Fixes

* let Chromium start on GitHub runners and allow the language services ([#143](https://github.com/sinemacula/.github/issues/143)) ([9ffd72d](https://github.com/sinemacula/.github/commit/9ffd72d0b1e031ecabf768c8eebdb26fcc4d771b))

## [3.6.0](https://github.com/sinemacula/.github/compare/v3.5.1...v3.6.0) (2027-01-02)


### Features

* expose release outputs and support manifest releases ([#141](https://github.com/sinemacula/.github/issues/141)) ([78a8caa](https://github.com/sinemacula/.github/commit/78a8caa4226f428ba6a9331edfb44e9a34ebcba4))

## [3.5.1](https://github.com/sinemacula/.github/compare/v3.5.0...v3.5.1) (2026-12-30)


### Bug Fixes

* **deps:** take the minimatch release that fixes CVE-2026-162207 ([#137](https://github.com/sinemacula/.github/issues/137)) ([4d1c81b](https://github.com/sinemacula/.github/commit/4d1c81b7b167a408ca5d7f2704d9c243b5c45114))

## [3.5.0](https://github.com/sinemacula/.github/compare/v3.4.0...v3.5.0) (2026-12-18)


### Features

* **mutation:** mutate the files changed tests are named for in the built-in scope ([#131](https://github.com/sinemacula/.github/issues/131)) ([49b3ca7](https://github.com/sinemacula/.github/commit/49b3ca7a58b10b6bb8e63adbf9d0ef6a9b5a2e7e))

## [3.4.0](https://github.com/sinemacula/.github/compare/v3.3.2...v3.4.0) (2026-12-16)


### Features

* **mutation:** compute the scoped mutation set in the workflow ([#126](https://github.com/sinemacula/.github/issues/126)) ([028a726](https://github.com/sinemacula/.github/commit/028a726016605a276d7ae76b8d028484293d5f28))


### Bug Fixes

* **mutation:** keep the finished shards' timings when a full sweep fails ([#125](https://github.com/sinemacula/.github/issues/125)) ([1853995](https://github.com/sinemacula/.github/commit/185399579cd83dbd83217fa130006605275f3f00))

## [3.3.2](https://github.com/sinemacula/.github/compare/v3.3.1...v3.3.2) (2026-12-08)


### Performance Improvements

* take PHP from prebuilt builds on Blacksmith and Depot runners ([#120](https://github.com/sinemacula/.github/issues/120)) ([897d1ce](https://github.com/sinemacula/.github/commit/897d1cea34a1de517c88e9e2b70b95e57d47fed1))

## [3.3.1](https://github.com/sinemacula/.github/compare/v3.3.0...v3.3.1) (2026-12-08)


### Bug Fixes

* install the latest PHP patch whatever the runner image holds ([#117](https://github.com/sinemacula/.github/issues/117)) ([57e37ba](https://github.com/sinemacula/.github/commit/57e37ba568de14e5beb8b3b12c1c74b53adbf13d))

## [3.3.0](https://github.com/sinemacula/.github/compare/v3.2.0...v3.3.0) (2026-12-07)


### Features

* add a reusable Lighthouse CI workflow for web repositories ([#115](https://github.com/sinemacula/.github/issues/115)) ([b1c3a82](https://github.com/sinemacula/.github/commit/b1c3a829da6c03a6e889af9b660afb8a104e5218))

## [3.2.0](https://github.com/sinemacula/.github/compare/v3.1.0...v3.2.0) (2026-11-17)


### Features

* let callers set the next release version ([#102](https://github.com/sinemacula/.github/issues/102)) ([577a46c](https://github.com/sinemacula/.github/commit/577a46ca6f3859aa460068d083bb9651cea1d0c4))

## [3.1.0](https://github.com/sinemacula/.github/compare/v3.0.3...v3.1.0) (2026-11-17)


### Features

* add a coverage gate action that fails on any uncovered line ([#100](https://github.com/sinemacula/.github/issues/100)) ([a4ec5e0](https://github.com/sinemacula/.github/commit/a4ec5e0e9807c6d84be9a720cebafeff5b61d1af))

## [3.0.3](https://github.com/sinemacula/.github/compare/v3.0.2...v3.0.3) (2026-11-17)


### Bug Fixes

* load the project Biome config under the shared qlty source ([#97](https://github.com/sinemacula/.github/issues/97)) ([2f88d85](https://github.com/sinemacula/.github/commit/2f88d85a38df2bf6bf3d7971312200feb25d2dc9))

## [3.0.2](https://github.com/sinemacula/.github/compare/v3.0.1...v3.0.2) (2026-11-16)


### Bug Fixes

* let test jobs inherit the caller's permissions ([#94](https://github.com/sinemacula/.github/issues/94)) ([039856f](https://github.com/sinemacula/.github/commit/039856fcc683f3833feb2d189f615bfdd123155b))

## [3.0.1](https://github.com/sinemacula/.github/compare/v3.0.0...v3.0.1) (2026-11-16)


### Bug Fixes

* let quality gate jobs inherit the caller's permissions ([#92](https://github.com/sinemacula/.github/issues/92)) ([c8a469c](https://github.com/sinemacula/.github/commit/c8a469cdac479931815b9d8b8ced744bd56e12a5))

## [3.0.0](https://github.com/sinemacula/.github/compare/v2.0.0...v3.0.0) (2026-11-16)


### ⚠ BREAKING CHANGES

* let the Node workflows sign in to AWS CodeArtifact through OIDC ([#90](https://github.com/sinemacula/.github/issues/90))

### Features

* let the Node workflows sign in to AWS CodeArtifact through OIDC ([#90](https://github.com/sinemacula/.github/issues/90)) ([288baa3](https://github.com/sinemacula/.github/commit/288baa38d4774d9dce3df94db8478b074de56396))

## [2.0.0](https://github.com/sinemacula/.github/compare/v1.13.0...v2.0.0) (2026-11-09)


### ⚠ BREAKING CHANGES

* grant packages: read so a caller's token can read a private registry ([#85](https://github.com/sinemacula/.github/issues/85))

### Features

* grant packages: read so a caller's token can read a private registry ([#85](https://github.com/sinemacula/.github/issues/85)) ([b48379a](https://github.com/sinemacula/.github/commit/b48379a52ca58e559eadf47f6a0d20f97256de5e))
* let the Node workflows authenticate a scoped npm registry ([#83](https://github.com/sinemacula/.github/issues/83)) ([421c4c1](https://github.com/sinemacula/.github/commit/421c4c1eb080cd5ca6ebfa07688b88f76e7a8183))

## [1.13.0](https://github.com/sinemacula/.github/compare/v1.12.0...v1.13.0) (2026-10-17)


### Features

* add a reusable Terraform tests workflow ([#76](https://github.com/sinemacula/.github/issues/76)) ([60dc8e7](https://github.com/sinemacula/.github/commit/60dc8e752de12fc6116cf26ea9f98f7dce0c0232))

## [1.12.0](https://github.com/sinemacula/.github/compare/v1.11.0...v1.12.0) (2026-10-14)


### Features

* **mutation:** advisory pull request mode and cancelled superseded runs ([#73](https://github.com/sinemacula/.github/issues/73)) ([39083c1](https://github.com/sinemacula/.github/commit/39083c1aaf7e3892ac77c7c780531b4e65c340e4))

## [1.11.0](https://github.com/sinemacula/.github/compare/v1.10.0...v1.11.0) (2026-10-11)


### Features

* **mutation:** balance the scoped shards by expected time ([#71](https://github.com/sinemacula/.github/issues/71)) ([b55a0a1](https://github.com/sinemacula/.github/commit/b55a0a1bb05be3c4971bfe9440c1960b12c8b166))

## [1.10.0](https://github.com/sinemacula/.github/compare/v1.9.1...v1.10.0) (2026-10-08)


### Features

* **mutation:** split the full sweep across runners ([#68](https://github.com/sinemacula/.github/issues/68)) ([da16784](https://github.com/sinemacula/.github/commit/da1678423be3c823391025627ca051a9fa301209))

## [1.9.1](https://github.com/sinemacula/.github/compare/v1.9.0...v1.9.1) (2026-09-29)


### Bug Fixes

* **ci:** give up on a stalled cache download after a minute ([#63](https://github.com/sinemacula/.github/issues/63)) ([58043cd](https://github.com/sinemacula/.github/commit/58043cdd28f48c706bc11f7a20f4ab4af63ca02d))

## [1.9.0](https://github.com/sinemacula/.github/compare/v1.8.1...v1.9.0) (2026-09-29)


### Features

* **mutation:** shard the scoped run and keep its cache across re-runs ([#61](https://github.com/sinemacula/.github/issues/61)) ([fc84d99](https://github.com/sinemacula/.github/commit/fc84d998d4e1363adcc50b3b753af00e9c8fc699))

## [1.8.1](https://github.com/sinemacula/.github/compare/v1.8.0...v1.8.1) (2026-08-10)


### Bug Fixes

* repair the mutation incremental cache ([#51](https://github.com/sinemacula/.github/issues/51)) ([e51d641](https://github.com/sinemacula/.github/commit/e51d641a5972b76edf7926362d4bab71472a57b0))

## [1.8.0](https://github.com/sinemacula/.github/compare/v1.7.0...v1.8.0) (2026-08-09)


### Features

* add mutation incremental caching ([#49](https://github.com/sinemacula/.github/issues/49)) ([aaf5432](https://github.com/sinemacula/.github/commit/aaf5432dcd78d6054f1bd29c048d1053556d1465))

## [1.7.0](https://github.com/sinemacula/.github/compare/v1.6.1...v1.7.0) (2026-08-08)


### Features

* **ci:** allow selecting runners for intensive Node jobs ([#46](https://github.com/sinemacula/.github/issues/46)) ([98a6561](https://github.com/sinemacula/.github/commit/98a6561766ccd424732480cc1dd6ab0775e7bbb0))

## [1.6.1](https://github.com/sinemacula/.github/compare/v1.6.0...v1.6.1) (2026-07-16)


### Bug Fixes

* drop the credentialed fetch from the scoped mutation gate ([#27](https://github.com/sinemacula/.github/issues/27)) ([650f5ae](https://github.com/sinemacula/.github/commit/650f5aeb59c5d94d97f84d780447a92ddd3c97ad))

## [1.6.0](https://github.com/sinemacula/.github/compare/v1.5.0...v1.6.0) (2026-07-16)


### Features

* add reusable Node test and quality-gate workflows ([#25](https://github.com/sinemacula/.github/issues/25)) ([9914cff](https://github.com/sinemacula/.github/commit/9914cff494ab7694a1b9e1d20806e428dbe71e06))

## [1.5.0](https://github.com/sinemacula/.github/compare/v1.4.0...v1.5.0) (2026-06-16)


### Features

* self-managed releases via the shared release workflow ([#11](https://github.com/sinemacula/.github/issues/11)) ([fdedf78](https://github.com/sinemacula/.github/commit/fdedf78e3745b4f76e2a53088cf5069b62488743))


### Bug Fixes

* upgrade release-please-action to v5 (Node 24) ([#13](https://github.com/sinemacula/.github/issues/13)) ([c106724](https://github.com/sinemacula/.github/commit/c106724dad330692c0a8df8bc12bb7eff1f6441c))
