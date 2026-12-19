# LexiFormosa

`LexiFormosa` は、台湾で使われる繁体字の単語を日本語4択で学ぶ Sites 上の Web ゲームです。Nuxt 4（Nuxt 5 互換モード）を使用し、アプリバージョンは [package.json](package.json) で管理します。

簡体字は表示せず、1問につき繁体字の単語を1つだけ出題します。ピンイン、カタカナ補助、ブラウザ音声による読み上げを使いながら、Level 1 から Level 3 までを1ルート10問で練習できます。

## プレイする

**[LexiFormosa を Sites で開く](https://lexi-formosa.builtguppy3.chatgpt.site)**

サイト所有者の ChatGPT アカウントでログインし、スマホや PC のブラウザから利用します。レベルを選べばすぐにゲームを開始できます。語彙データはデプロイ時に配信済みのため、プレイ前のセットアップは不要です。

### 学習記録と端末間同期

最高スコア・最高連続数、復習履歴・定着度、日別の成績・完走ルート数・ことば切符を Sites の D1 データベースに保存します。同じ ChatGPT アカウントで別の端末を開くと記録を引き継げます。

開始画面で学習記録の同期状況を確認できます。通信エラー時は未送信の回答をブラウザに保留し、通信の回復後に自動で再送します。

以前の Sites 版でブラウザ内に保存された記録は、そのブラウザで最初に開いたときに取り込みます。複数の旧端末に記録がある場合は、最高記録と累計の最大値を採用し、単語の定着度は直近の学習状況を優先します。

## ゲームの特徴

- 繁体字の単語を日本語4択で回答
- Level 1 は 1文字、Level 2 は 2文字、Level 3 は 3文字以上の実用語を扱う
- ピンイン、カタカナ補助、`SpeechSynthesis` による単語読み上げ
- 日付・レベル・当日の完走数から再現できる「今日の10語」ルート。完走後は未出題中心の次の10語へ進み、日付をまたいだ後の新しいルート開始時は当日の記録へ切り替えます
- 間違えた語を復習リストへ追加し、次のルートで最大4語まで優先出題
- 単語ごとの定着度、当日の最高正解数、完走ルート数、ことば切符（金・銀・銅）を保存
- 正解時は1〜2連続で10点、3〜4連続で15点、5〜6連続で20点、7連続以上で25点を加算
- 1語の定着度は正解で1上がり、不正解で1下がる。3で定着扱いとなり、間違えたことがあり定着度2未満の語を復習候補にする
- ことば切符はセッション終了時の正解数に応じて、6問以上で銅、8問以上で銀、10問正解で金
- 10問への回答でルート完走。途中で3回連続不正解になるとセッション終了
- Level 1-3 ごとの最高スコアと最高連続数を保存
- 開始画面でレベル選択、最高記録、復習待ち、定着語数、今日の結果、次のルート番号をまとめて表示
- UI は単色面と直線的なカードを中心にしたモダンなフラットデザイン。楕円ラベルや多用したグラデーションに依存しない
- 390px 前後のスマホ幅を中心に、開始ボタン、10問の進行、スコア、連続数、連続不正解で終了までの回数、4択を追いやすく設計。Level 3 の長い単語は狭い幅で折り返し、横スクロールを発生させません。PC 幅にもレスポンシブ対応
- スマホ版のレベルカードは `基礎 / 日常 / 実用` の短い説明を添え、記録詳細より先に開始操作を案内
- PC 版の最高記録カードはクリックでレベル選択と連動し、スマホ版は選択中レベルの `Level / 語数` と記録・復習状況を省スペース表示
- PC 版の選択肢カードには数字キーに対応する番号を表示し、キーボードでも回答と次問遷移を操作可能
- PC 版の回答後は結果帯と `次の問題` を同じ視野に配置し、スマホ版は回答後の操作を縦積みで案内
- 不正解時は `正解は「xxx」です。残りn回で終了します。` の形で正解と残り回数を表示
- 連続不正解で終了まであと1回の場面では、HUD と問題カードに警告表示・短い警告音を出す
- 進行中の中断は確認を挟み、誤操作でルートを離れないようにする。回答済みの単語別学習履歴と最高記録は保持し、未完走のルート数は加算しない
- 回答後に次の操作と Google 翻訳 / Weblio の外部確認リンクを表示。完走時は `次の10語へ`、途中終了時は `この10語に再挑戦` を主役にし、外部確認リンクは二次情報として表示。スマホ版では回答後に不要な選択肢を隠して縦幅を節約
- ゲーム終了時は最後の単語と正解を結果カード内に残し、再挑戦または次の10語への操作を最初の画面内に表示
- ゲーム開始、次の問題、再開、トップ復帰の主要遷移ではページ上部へ戻る
- Apple touch icon を同梱し、スマホブラウザの自動アイコン取得にも対応
- `metadata.json` の取得に失敗しても、語彙本体があればゲームは継続

## 開発環境

- Nuxt 4 / Nuxt 5 互換モード / Vue 3
- Node.js 24 LTS / npm 11 / Volta
- TypeScript 7 / Golar / Zod
- Biome 2
- Vitest 5 / Playwright
- Sites / Cloudflare Worker / D1

Nuxt 4 で `future.compatibilityVersion: 5` を有効にし、Nuxt 5 の既定値を先行適用しています。設定は [nuxt.config.ts](nuxt.config.ts) を確認してください。

### 配信データの準備

開発・リリース担当者は Volta を使い、[package.json](package.json) に固定した Node.js と npm で作業します。配信用語彙の初回準備は次のコマンドで実行します。

```bash
npm ci
npm run setup:data
npx playwright install chromium
```

`npm run setup:data` は TOCFL と MJdic の既定ソースを取得し、配信用の語彙データを生成・検証します。既定 URL の利用にはインターネット接続が必要です。取得済みのスナップショットから作り直す場合は `npm run generate:data` を使います。任意の TBCL 入力や取得先の指定方法は [辞書ソースと再生成手順](docs/dictionary-sources.md) を参照してください。

### Sites のリリース更新

機能ブランチで変更・検証を行い、`main` への反映は Pull Request 経由で行います。リリース対象のコードと配信用語彙を用意して、次を実行します。

```bash
npm run check:data
npm run test:e2e:sites
```

`npm run test:e2e:sites` は配信用ビルドを生成してから検証を行います。ビルドのみ実行する場合は `npm run build:sites` を使います。Sites 用ビルドの構成は次のとおりです。

- `dist/client/` — ブラウザ用アプリ、アイコン、配信用のレベル別辞書
- `dist/server/` — 認証済みユーザーの学習記録を処理する Worker
- `.openai/hosting.json` — 既存の Sites プロジェクト ID と D1 バインディング
- `drizzle/` — 学習記録テーブルの SQL マイグレーション

Sites の公開手順で同じプロジェクト ID を再利用し、配信用ビルドと公開設定を登録します。閲覧はサイト所有者のみに制限し、既存の D1 バインディングと適用済みマイグレーションを維持します。Sites が未適用のマイグレーションをデプロイ時に適用します。

生成済み語彙データや外部ソーススナップショットを Git リポジトリへ含めず、所有者限定の配信ビルドに必要な語彙 JSON のみ収めます。公開後の確認項目は [design-qa.md](design-qa.md) を参照してください。

### 開発用プレビュー

配信時と同じ画面・ゲームロジックを開発環境で確認する場合は、語彙を準備してから次を実行します。

```bash
npm run dev
```

Nuxt の開発用サーバーでは学習記録をブラウザ内に保存します。Sites 上の D1 に保存する本番の同期動作は Sites 向けビルドと専用 E2E で検証します。

## コマンド一覧

| コマンド | 用途 |
| --- | --- |
| `npm run build:sites` | 配信用の語彙と記録同期用 Worker を含む Sites ビルドを `dist/` に生成 |
| `npm run test:e2e:sites` | Sites ビルドを生成し、学習記録の同期・再送・端末間の引き継ぎを検証 |
| `npm run dev` | 開発用プレビューサーバーを起動 |
| `npm run build` | 開発用互換性確認の Node.js ビルドを生成 |
| `npm run preview` | `npm run build` 後の Node.js ビルドを確認 |
| `npm run typecheck` | Golar による Nuxt / TypeScript の型検査 |
| `npm test` | Unit と開発用 E2E を順に実行（Chromium の導入が必要） |
| `npm run test:unit` | Vitest を1回実行 |
| `npm run test:unit:coverage` | Unit テストのカバレッジを生成 |
| `npm run test:watch` | Vitest を watch モードで起動 |
| `npm run test:e2e` | 開発用 Node.js ビルドで主要導線・互換性を検証 |
| `npm run setup:data` | 外部ソースの取得またはコピー、生成、検証を一括実行 |
| `npm run generate:data` | ローカルのソーススナップショットから語彙を再生成 |
| `npm run check:data` | 生成済み語彙のスキーマと品質条件を検証 |
| `npm run audit:data` | 要レビューの日本語ラベルを抽出 |
| `npm run lint` | Biome の静的検査を実行 |
| `npm run lint:fix` | Biome で安全に自動修正できる箇所を書き換え |
| `npm run prepare` | Nuxt の型・生成ファイルを準備 |

## 配信語彙データ

生成済み辞書データは公開リポジトリに同梱しません。配信語彙は TOCFL と `data/manual-vocabulary.json` を土台としてビルド前に生成します。MJdic は日本語候補と発音補完に使います。TBCL は任意で候補とレベル判定を補い、指定ファイルまたは既存のスナップショットがある場合に読み込みます。

- `public/wordlists/vocabulary-level-*.json` を Sites ビルドの `dist/client/wordlists/` へ収め、実行時は必要なレベルだけ遅延読み込みします
- `public/wordlists/metadata.json` は件数表示用の補助データです。取得に失敗しても出題を継続します
- `data/manual-vocabulary.json` は必ず入れたい高品質語の seed と発音補完に使います
- `data/manual-vocabulary.json` に持たせるのは `id / trad / ja / category / pronunciation?` だけで、`level / length / sources / taiwanPriority` は生成時に再計算します
- 自動生成で拾いにくいが教材として入れたい語は `data/manual-vocabulary.json` に追加します
- それとは別に、ごく少数の基礎語だけ [scripts/lib/vocabulary-candidate-pipeline.mjs](scripts/lib/vocabulary-candidate-pipeline.mjs) の preferred-label map で日本語ラベルを固定しています
- 生成時は `data/vocabulary-candidates.json` に publishable 判定と却下理由を残します
- 生成時の hard gate は簡体字混入、記号だけ、ASCII のみ、参照・略語・分類詞メタ、MJdic 単独根拠など誤爆しにくい条件に絞ります
- `npm run audit:data` は説明文風ラベル、姓っぽいラベル、同一訳過多などの怪しい日本語ラベルを `data/review-batches/vocabulary-audit.json` に一覧化します
- 生成物と外部ソーススナップショットは Git 管理対象にしません

辞書ソースと再生成手順の詳細は [docs/dictionary-sources.md](docs/dictionary-sources.md)、権利上の注意は [NOTICE.md](NOTICE.md) を参照してください。

## ライセンスとデータの取り扱い

このリポジトリのコード、設定、ドキュメント、テストは [MIT License](LICENSE) で提供します。npm 依存パッケージはそれぞれのライセンスに従います。

外部ソーススナップショットと、そこから生成した語彙・レビュー用 JSON は MIT License の対象外です。再配布条件は使用した各ソースとその版に応じて確認してください。一次情報は [NOTICE.md](NOTICE.md) にまとめています。

## 検証方針

テストは、出題ロジック、状態遷移、語彙検証、非同期失敗時の継続、主要なゲーム導線を優先します。CSS の細部や重複した表示構造だけを固定するテストは避けます。現在のデザイン方針として、`tests/unit/design-system.test.ts` でグラデーション背景とフルピル形状の再導入を防ぎ、Playwright で狭い幅の Level 3 長語が横にはみ出さないことを確認しています。

通常の確認:

```bash
npm run prepare
npm run lint
npm run test:unit
npm run typecheck
npm run build
```

UI の主要導線を変更した場合は、上記に加えて開発用 E2E を実行します。

```bash
npm run test:e2e
```

`npm run test:e2e` は Playwright の Chromium を使い、Node.js ビルドを `/lexi-formosa/` 配下で検証します。ゲーム導線はテスト用語彙を使うため、配信用辞書の生成前でも実行できます。

Sites へ配信する変更では、配信用語彙を準備して `npm run test:e2e:sites` を実行します。Sites 向けのブラウザ用アプリと Worker をビルドし、テスト専用の SQLite データベースを使って旧記録の取り込み、通信エラー後の再送、別ブラウザへの同期を検証します。

`npm run typecheck` は [golar.config.ts](golar.config.ts) と Nuxt が生成する `.nuxt` の型検査設定を使います。開発依存をインストールすると実行できます。Nuxt のテスト環境に固有の設定は [AGENTS.md](AGENTS.md) を参照してください。

本番環境の詳細な動作確認、画面・レスポンシブ・アクセシビリティの確認基準は [design-qa.md](design-qa.md) にまとめています。
