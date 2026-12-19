# LexiFormosa

`LexiFormosa` は、台湾で使われる繁体字の単語を日本語4択で学ぶ Nuxt 4（Nuxt 5 互換モード）ゲームです。公開リポジトリ名と npm package 名は `lexi-formosa` で、アプリバージョンは [package.json](package.json) を正とします。

簡体字は表示せず、1問につき繁体字の単語を1つだけ出題します。ピンイン、カタカナ補助、ブラウザ音声による読み上げを使いながら、Level 1 から Level 3 までを1ルート10問で練習できます。

## オンラインでプレイ

公開先は [LexiFormosa on Sites](https://lexi-formosa.builtguppy3.chatgpt.site) です。サイト所有者の ChatGPT アカウントで開くと、スマホや PC のブラウザですぐに遊べます。オンライン版はデプロイ時点のローカル版と同じ語彙を使います。

Sites 版では、最高スコア・最高連続数、復習履歴・定着度、当日の結果・完走ルート数を ChatGPT アカウントにひも付けて保存します。同じアカウントで別の端末を開くと記録を引き継げます。これまでの Sites 版の端末内記録は、そのブラウザで最初に開いたときに取り込みます。複数の旧端末に記録がある場合、最高記録と累計は大きい値を採用し、単語の定着度は直近の学習状況を優先します。

オンライン版の学習記録は Sites の D1 に保存します。ブラウザの `localStorage` は通信エラー時の表示用キャッシュ、未送信回答の保留、旧データの初回取り込みに使います。通信が回復すると自動で再送し、開始画面で同期状況を確認できます。

## Features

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

## Stack

- Nuxt 4 / Nuxt 5 互換モード / Vue 3
- Node.js 24 LTS / npm 11 / Volta
- TypeScript 7 / Golar / Zod
- Biome 2
- Vitest 5 / Playwright

Nuxt 4 で `future.compatibilityVersion: 5` を有効にし、Nuxt 5 の既定値を先行適用しています。設定は [nuxt.config.ts](nuxt.config.ts) を確認してください。

## ローカルでプレイ

Volta を使うと、[package.json](package.json) に固定した Node.js と npm で実行できます。

```bash
npm ci
npm run setup:data
npm run dev
```

起動後は、ターミナルに表示されたローカル URL をブラウザで開きます。

`npm run setup:data` は TOCFL と MJdic の既定ソースを取得し、ローカルで語彙データを生成・検証します。既定 URL の利用にはインターネット接続が必要です。取得済みのスナップショットから作り直す場合は `npm run generate:data` を使います。任意の TBCL 入力や取得先の指定方法は [辞書ソースと再生成手順](docs/dictionary-sources.md) を参照してください。

ローカル実行時の最高記録、復習リスト、定着度、当日の結果と完走ルート数はブラウザの `localStorage` に保存します。ページを再読み込みすると開始画面へ戻り、保存した記録から次のルートを案内します。ローカル実行用のサイトデータを削除すると、これらの記録も削除されます。

Playwright を初めて使うときや更新したときは、対応する Chromium をインストールしてください。

```bash
npx playwright install chromium
```

## Scripts

| コマンド | 用途 |
| --- | --- |
| `npm run dev` | Nuxt 開発サーバーを起動 |
| `npm run build` | 本番用ビルドを生成 |
| `npm run build:sites` | ローカルで生成した語彙と記録同期用 Worker を含む Sites ビルドを `dist/` に生成 |
| `npm run preview` | `npm run build` 後の本番用ビルドをローカル確認 |
| `npm run typecheck` | Golar による Nuxt / TypeScript の型検査 |
| `npm test` | Unit と E2E を順に実行（Chromium の導入が必要） |
| `npm run test:unit` | Vitest を1回実行 |
| `npm run test:unit:coverage` | Unit テストのカバレッジを生成 |
| `npm run test:watch` | Vitest を watch モードで起動 |
| `npm run test:e2e` | Playwright の主要導線テストを実行 |
| `npm run setup:data` | 外部ソースの取得またはコピー、生成、検証を一括実行 |
| `npm run generate:data` | ローカルのソーススナップショットから語彙を再生成 |
| `npm run check:data` | 生成済み語彙のスキーマと品質条件を検証 |
| `npm run audit:data` | 要レビューの日本語ラベルを抽出 |
| `npm run lint` | Biome の静的検査を実行 |
| `npm run lint:fix` | Biome で安全に自動修正できる箇所を書き換え |
| `npm run prepare` | Nuxt の型・生成ファイルを準備 |

## Sites に公開

`npm ci` と語彙の生成を済ませてから `npm run build:sites` を実行し、[公開設定](.openai/hosting.json) と `dist/` を既存の Sites プロジェクトへ所有者専用でデプロイします。ビルドには `public/wordlists/` の配信用 JSON を使います。データベースのスキーマは `drizzle/` の SQL マイグレーションで管理します。Sites がデプロイ時に適用します。

## Data

生成済み辞書データは公開リポジトリに同梱しません。語彙は TOCFL と `data/manual-vocabulary.json` を土台としてローカル生成します。MJdic は日本語候補と発音補完に使います。TBCL は任意で候補とレベル判定を補い、指定ファイルまたは既存のスナップショットがある場合に読み込みます。

- 実行時は `public/wordlists/vocabulary-level-*.json` を必要なレベルだけ遅延読み込みします
- `public/wordlists/metadata.json` は件数表示用の補助データです
- `data/manual-vocabulary.json` は必ず入れたい高品質語の seed と発音補完に使います
- `data/manual-vocabulary.json` に持たせるのは `id / trad / ja / category / pronunciation?` だけで、`level / length / sources / taiwanPriority` は生成時に再計算します
- 自動生成で拾いにくいが教材として入れたい語は `data/manual-vocabulary.json` に追加します
- それとは別に、ごく少数の基礎語だけ [scripts/lib/vocabulary-candidate-pipeline.mjs](scripts/lib/vocabulary-candidate-pipeline.mjs) の preferred-label map で日本語ラベルを固定しています
- 生成時は `data/vocabulary-candidates.json` に publishable 判定と却下理由を残します
- 生成時の hard gate は簡体字混入、記号だけ、ASCII のみ、参照・略語・分類詞メタ、MJdic 単独根拠など誤爆しにくい条件に絞ります
- `npm run audit:data` は説明文風ラベル、姓っぽいラベル、同一訳過多などの怪しい日本語ラベルを `data/review-batches/vocabulary-audit.json` に一覧化します
- 生成物と外部ソーススナップショットは Git 管理対象にしません

辞書ソースと再生成手順の詳細は [docs/dictionary-sources.md](docs/dictionary-sources.md)、権利上の注意は [NOTICE.md](NOTICE.md) を参照してください。

## License And Data Notice

このリポジトリのコード、設定、ドキュメント、テストは [MIT License](LICENSE) で提供します。npm 依存パッケージはそれぞれのライセンスに従います。

外部ソーススナップショットと、そこから生成した語彙・レビュー用 JSON は MIT License の対象外です。再配布条件は使用した各ソースとその版に応じて確認してください。一次情報は [NOTICE.md](NOTICE.md) にまとめています。

## Test Policy

テストは、出題ロジック、状態遷移、語彙検証、非同期失敗時の継続、主要なゲーム導線を優先します。CSS の細部や重複した表示構造だけを固定するテストは避けます。現在のデザイン方針として、`tests/unit/design-system.test.ts` でグラデーション背景とフルピル形状の再導入を防ぎ、Playwright で狭い幅の Level 3 長語が横にはみ出さないことを確認しています。

通常の確認:

```bash
npm run prepare
npm run lint
npm run test:unit
npm run typecheck
npm run build
```

UI の主要導線を変更した場合は、上記に加えて次を実行します。

```bash
npm run test:e2e
```

`npm run test:e2e` は Playwright の Chromium を使い、本番ビルドを `/lexi-formosa/` 配下で検証します。ゲーム導線はテスト用の語彙を使うため、ローカルの辞書生成前でも実行できます。

`npm run typecheck` は [golar.config.ts](golar.config.ts) と Nuxt が生成する `.nuxt` の型検査設定を使います。開発依存をインストールすると実行できます。Nuxt のテスト環境に固有の設定は [AGENTS.md](AGENTS.md) を参照してください。

開発時は `npm run dev`、本番相当の確認は `npm run build` 後に `npm run preview` を使います。現在の画面・レスポンシブ・アクセシビリティ確認基準は [design-qa.md](design-qa.md) にまとめています。
