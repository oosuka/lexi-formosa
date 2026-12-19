# AGENTS.md

このリポジトリで作業する人間およびエージェント向けの運用ガイドです。ユーザー向け説明、進捗報告、レビュー結果は日本語で行ってください。

## プロジェクト方針

- `lexi-formosa` は、台湾で使われる繁体字の単語を日本語4択で学ぶ Web ゲームです。通常の利用先は [Sites](https://lexi-formosa.builtguppy3.chatgpt.site) とし、ローカル実行は開発・検証用とします。
- UI と出題データに簡体字を表示しないでください。
- 出題対象は単語のみです。文章・例文は出しません。
- Public リポジトリには生成済み辞書データを同梱しません。
- 配信語彙は `public/wordlists/*.json` から `dist/client/wordlists/` に収め、Sites の実行時はレベル単位で遅延読み込みします。
- `metadata.json` は補助表示用です。取得失敗だけでゲーム本体を止めないでください。
- Sites 向けには `npm run build:sites` で `dist/client/`（配信アプリ・語彙）と `dist/server/`（Worker）を生成します。公開先は `.openai/hosting.json` で管理し、閲覧はサイト所有者のみに制限します。
- 本番の学習記録は Worker を介して Sites の D1 に保存し、認証済み ChatGPT アカウントIDで参照します。DB のスキーマは `drizzle/` のマイグレーションで管理します。

## 実装メモ

- フレームワーク: Nuxt 4 / Vue 3
- Nuxt 5 互換モード: `future.compatibilityVersion: 5`
- Nuxt 設定: `nuxt.config.ts`
- ランタイム: Node.js 24 LTS / npm 11。Volta の固定バージョンは [package.json](package.json) を参照してください。
- ツール: Volta / Biome 2 / TypeScript 7 / Golar / Zod / Vitest 5 / Playwright
- Biome では Markdown の自動整形を無効にしています。
- 型検査設定: `golar.config.ts`
- Vue Router のルート型検査がプロジェクトルートを参照するよう、`nuxt.config.ts` で `compilerOptions.rootDir` を指定します。
- Vitest の Nuxt 環境では `@nuxt/test-utils` 由来の `NUXT_B7021` を避けるため、`vitest.config.ts` でテスト時だけ `experimental.viteEnvironmentApi` を無効にします。アプリ本体の互換モードは変更しません。
- 主要画面: `app/pages/index.vue`
- ゲーム状態: `app/composables/useTraditionalTrainer.ts`
- 学習記録同期: `app/composables/useLearningSync.ts`
- 学習記録 API・検証: `sites/worker.mjs`、`sites/learning-validation.mjs`
- UI 派生状態: `app/composables/useTrainerSessionUi.ts`
- 出題ロジック: `app/utils/trainer.ts`
- 語彙ロード: `app/utils/vocabulary.ts`
- 語彙生成: `scripts/generate-vocabulary.mjs` と `scripts/lib/`
- 共有型: `shared/types/vocabulary.ts`、`shared/types/learning.ts`

## ゲーム仕様

- Level 1 は 1文字、Level 2 は 2文字、Level 3 は 3文字以上の実用語を対象にします。
- 正解は通常10点、3連続正解から15点、5連続正解から20点、7連続正解から25点を加算します。
- 3回連続で不正解になるとセッションを終了します。
- 不正解時の結果帯は `正解は「xxx」です。残りn回で終了します。` の形にします。
- 開始画面にはレベル選択、ゲーム開始ボタン、ルール要約、最高記録、復習待ち、定着語数、当日の結果、次のルート番号を表示します。
- スマホ版のレベルカードには `基礎 / 日常 / 実用` の短い説明を表示し、ゲーム開始ボタンを記録詳細より先に案内します。
- PC 版の最高記録カードはクリックでレベル選択と連動させ、レベル選択時と同じ効果音を使います。
- スマホ版の開始ボタン付近には、選択中レベルの `Level / 語数` と `最高スコア / 最高連続数 / 復習待ち / 定着した語` を省スペース表示します。
- PC 版の選択肢カードには数字キーと対応する番号を表示します。スマホ版では番号を表示しません。
- PC 版の回答後は結果帯と `次の問題` を同じ視野に置き、スマホ版は回答後の操作を縦積みで案内します。
- PC 版では数字キーで回答し、開始前または回答後は Enter キーで主要遷移を実行できます。
- HUD の `終了まで` は、連続不正解で終了するまでの残り回数を3本のメーターで示します。
- 不正解後はコンボ案内を隠して正解と残り回数を優先し、正解後は次のボーナス条件を表示します。
- 同じ日・同じレベルでは、完走するたびに未出題中心の次の10語へ進み、完走ルート数を保存します。日付をまたいだ後の新しいルート開始時は当日の記録とルート番号へ切り替え、進行中のルートはそのまま保持します。
- 回答・最高記録・単語別学習履歴・日別結果は D1 に同期します。Sites での `localStorage` はオフライン表示用キャッシュ、未送信イベントおよび旧データの初回取り込みに使います。開発用プレビューの記録はブラウザ内に保存します。
- 1ルートには復習候補を最大4語まで含めます。単語別の定着度は正解で1上げ、不正解で1下げ、3で定着扱いにします。間違えたことがあり定着度2未満の語を復習候補にします。
- ことば切符はセッション終了時の正解数に応じて、6問以上で銅、8問以上で銀、10問正解で金とします。
- 進行中の `中断` は確認を挟みます。中断までに記録済みの単語別学習履歴と最高記録は保持し、ルート完走数は加算しません。
- ゲーム終了時は問題カードを畳み、最後の繁体字、正解、誤答時に選んだ答えを結果カード内へ表示します。
- ゲーム終了後は、完走時に `次の10語へ`、3連続不正解時に `この10語に再挑戦` と `トップへ戻る` を表示します。
- `ゲームを始める`、`次の問題`、`次の10語へ`、`この10語に再挑戦`、`トップへ戻る` の主要遷移後はページ上部へ戻します。
- Google 翻訳と Weblio の外部確認リンクは、回答後に別タブで開きます。
- スマホ版では回答後に選択肢のうち選択したものと正解以外を非表示にして縦幅を節約します。PC 版は4択カードを表示したままにします。
- 単語音声はブラウザの `SpeechSynthesis`、効果音は `Web Audio API` を使います。問題開始時は音声を自動再生し、外部 TTS は前提にしません。

## UI 方針

- 既存の1ページ構成と、単色面・明確な境界線・控えめな影を中心にしたモダンなフラットデザインを維持してください。
- なんでも楕円で囲む表現、`999px` のフルピル形状、装飾目的のグラデーション多用は再導入しないでください。
- 色、タイポグラフィ、余白、角丸、影、ボタンの役割を既存画面と揃えてください。
- `focus-visible`、十分なコントラスト、44px 以上の操作領域、`prefers-reduced-motion` を前提にしてください。
- 回答結果やゲーム終了などの状態更新は、支援技術にも伝わるように通知可能な構造を保ってください。
- 正誤フィードバックは通常状態より強くしてよいですが、通常時の文法を壊さない範囲に留めてください。
- UI 変更では Apple Human Interface Guidelines と Apple Design の考え方を参照してください。
- `public/apple-touch-icon*.png` はスマホブラウザが自動取得するため、欠落させないでください。
- Level 3 の長い語はスマホ幅で折り返しを許容し、横スクロールを発生させないでください。

## 開発ルール

- 作業は機能ブランチで行い、`main` へのマージは Pull Request 経由にしてください。
- バージョン変更時は `package.json` と `package-lock.json` のバージョンを同期してください。
- Sites のリリースでは既存のプロジェクト ID、所有者限定アクセス、D1 バインディングを維持してください。適用済みの SQL マイグレーションはそのまま保持し、スキーマ変更は新しいマイグレーションとして追加します。
- 既存の設計意図を崩さず、小さく安全に変更してください。
- 無関係なリファクタ、命名変更、広範な整形を混ぜないでください。
- GitHub の公開リポジトリ名と npm package 名は `lexi-formosa` を前提にしてください。
- Public リポジトリとして公開しやすい構成を維持してください。
- コード、設定、ドキュメント、テストは MIT License 対象ですが、外部ソーススナップショットと生成済み語彙 JSON は MIT License 対象外として扱ってください。
- このリポジトリのコミットメッセージは、要点が分かる日本語1行で記述してください。
- 語彙ロードは、可能な限り必要なレベルだけ読む形を維持してください。
- レベル切替や初期化の非同期処理では、古いリクエストが新しい state を上書きしないようにしてください。
- 音声や効果音を変更する場合は、ブラウザ標準 API で完結するか、SSR 時に安全かを確認してください。
- 読み方のカタカナ表記は補助情報です。発音の完全再現を前提にしないでください。
- `package.json` の `overrides` は `archiver` と `js-beautify` の該当バージョンに限定し、脆弱性を修正した間接依存を指定しています。
- `esbuild` と `fsevents` は npm パッケージで提供されるプラットフォーム用バイナリを使い、インストールスクリプトは `allowScripts` で明示的に無効にしています。
- `npm audit` には、`@mapbox/node-pre-gyp` が依存する `tar` 7 系の高重大度の指摘が残っています。`tar` 8 系では依存元が使うストリームとコールバックの API が廃止されています。[tar の変更履歴](https://github.com/isaacs/node-tar/blob/main/CHANGELOG.md#80)

変更提案の優先順位:

1. 正しさ
2. 繁体字・台湾華語方針の維持
3. 学習体験の分かりやすさ
4. パフォーマンス
5. 実装の単純さ

## 語彙データ

- 語彙生成は TOCFL 入力と `data/manual-vocabulary.json` を必須の土台にし、TBCL は任意入力として出題候補と補助レベル判定に使います。MJdic は日本語候補と発音補完に必要ですが、単独採用根拠にはしません。
- `npm run setup:data` は TOCFL と MJdic を既定 URL から取得し、TBCL は `TBCL_SOURCE_PATH` または `TBCL_SOURCE_URL` がある場合だけ取得・コピーします。`npm run generate:data` はローカルのスナップショットまたは `*_SOURCE_PATH` だけを読み、ダウンロードしません。
- 外部ソーススナップショットは `data/source-snapshots/` にローカル保存されますが、Public リポジトリへ同梱しないでください。
- `data/manual-vocabulary.json` は必ず入れたい高品質語の seed deck と発音補完に使います。
- `data/manual-vocabulary.json` には `id / trad / ja / category / pronunciation?` だけを持たせ、`level / length / sources / taiwanPriority` は生成時に再計算します。
- 自動生成で拾いにくいが教材として必ず入れたい語は `data/manual-vocabulary.json` に追加してください。
- `scripts/lib/vocabulary-candidate-pipeline.mjs` には、ごく少数の基礎語に対する preferred-label map が残っています。`data/manual-vocabulary.json` 以外の静的語彙要素は、現状ここだけです。
- 生成時の hard gate は簡体字混入、記号だけ、ASCII のみ、参照・略語・分類詞メタ、MJdic 単独根拠など誤爆しにくい条件に絞ってください。
- 説明文風ラベル、姓っぽいラベル、同一訳過多などは `npm run audit:data` の監査対象に寄せ、個別語の reject list を増やさないでください。
- 日本語訳は、辞書としての完全性より学習ゲームとして自然で分かりやすいことを優先します。ただし誤解を招く訳は避けてください。
- 生成物の直接手編集は避け、`npm run setup:data` または `npm run generate:data` で再生成してください。
- 辞書や再配布に関わる変更では [NOTICE.md](NOTICE.md) と [docs/dictionary-sources.md](docs/dictionary-sources.md) を確認してください。

原則として手で編集しない生成物:

- `data/vocabulary-candidates.json`
- `data/vocabulary.json`
- `data/vocabulary-metadata.json`
- `data/vocabulary-level-*.json`
- `data/review-batches/*.json`
- `data/source-snapshots/*`
- `public/wordlists/vocabulary-level-*.json`
- `public/wordlists/metadata.json`

## テスト方針

- 本質テストを優先してください。出題ロジック、状態遷移、語彙検証、非同期失敗時の継続、主要なゲーム導線を守ります。
- CSS クラス、細かな配置、重複した表示構造だけを固定するテストは避けてください。
- UI の主要導線を変えた場合は Playwright で最小 E2E を確認してください。
- `npm run test:e2e:sites` は Sites の配信ビルドとテスト専用 SQLite を使って、記録の同期、再送、端末間引き継ぎ、未認証アクセスの拒否を検証します。配信用語彙をあらかじめ準備してください。
- `npm run test:e2e` は `/lexi-formosa/` 配下の開発用 Node.js ビルドを使い、テスト用語彙によるゲーム導線と静的アイコンの配信を検証します。
- フラットデザイン方針を変える場合は `tests/unit/design-system.test.ts` も更新し、意図した制約変更であることを説明してください。
- `npm run typecheck` は Golar / `@golar/vue` で実行してください。`golar.config.ts` と型チェッカーの依存関係を維持してください。

通常のコード変更:

```bash
npm run prepare
npm run lint
npm run test:unit
npm run typecheck
npm run build
```

Sites 向けの変更を配信する前に、配信用語彙の準備を済ませて次も実行してください。

```bash
npm run check:data
npm run test:e2e:sites
```

`npm run test:e2e:sites` は `npm run build:sites` を含みます。

語彙や生成スクリプトを変更した場合:

```bash
npm run prepare
npm run setup:data
npm run check:data
npm run audit:data
npm run lint
npm run test:unit
npm run typecheck
npm run build
npm run test:e2e:sites
```

UI の主要導線や E2E を変更した場合:

```bash
npm run prepare
npm run lint
npm run test:unit
npm run test:e2e
npm run typecheck
npm run build
npm run test:e2e:sites
```

## ドキュメント同期

コード、設定、コマンド、運用方針、機能仕様を変えた場合は、関連する Markdown も同じ作業内で更新してください。

- 使い方や挙動が変わる場合: `README.md`
- 作業ルールや検証手順が変わる場合: `AGENTS.md`
- 画面構成、主要導線、レスポンシブ仕様、アクセシビリティ確認が変わる場合: `design-qa.md`
- 辞書、生成、データソースが変わる場合: `docs/dictionary-sources.md`
- 権利や再配布注意が変わる場合: `NOTICE.md`

## レビュー方針

- `/review` 相当の出力は日本語で行い、重大度順にバグ、回帰リスク、仕様漏れ、テスト不足を指摘してください。
- 指摘には可能な限りファイルパスと行番号を含めてください。
- 具体的に修正可能な指摘は、確認待ちにせず修正、検証、報告まで進めてください。
- 仕様選択、互換性喪失、データ破壊、ユーザー変更との衝突がある場合だけ、理由を明示して確認してください。

## 避けること

- 簡体字を UI や出題語彙に出すこと
- 生成 JSON を根本原因の確認なしに手修正すること
- 大規模辞書を直接 `import` して初期バンドルを肥大化させること
- 外部依存の重い音声サービスを前提にすること
- 英語ベースでユーザー向け説明を書くこと
