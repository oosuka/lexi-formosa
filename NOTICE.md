# NOTICE

この文書は、`lexi-formosa` のコードと辞書データの配布条件を示します。

外部ソースの記載内容と公開状態の最終確認日 2026-12-16

## License Scope

- このリポジトリのソースコード、設定、ドキュメント、テストは、特記がない限り [LICENSE](LICENSE) に記載した MIT License で提供します。
- npm 依存パッケージはこのリポジトリに再ライセンスされません。各パッケージのライセンスに従ってください。
- 外部ソーススナップショットと、そこから生成した語彙・レビュー用 JSON は MIT License の対象外です。
- `data/manual-vocabulary.json` はこのリポジトリ側で管理する手入力 seed データです。ただし、生成済み語彙に混ぜた出力物は外部ソース由来データと一体になるため、出力物全体については下記の第三者データ条件を確認してください。

## Data Separation

- 生成済み辞書データは再配布リスクを避けるため公開リポジトリに同梱しません。
- 外部ソーススナップショットは `data/source-snapshots/` にローカル保存されますが、Git 管理対象にしません。
- ローカルで実行する利用者は `npm run setup:data` を実行し、外部ソースを各自の環境で取得して語彙データを生成します。
- Sites 版は、ローカルで生成済みの出題用 JSON をサイト所有者だけがアクセスできる環境で配信します。生成済みデータは Git 管理対象外です。
- `data/review-batches/*.json` は生成済み語彙から作るレビュー補助データであり、生成済み辞書データと同じく同梱しません。

## Referenced Sources

- TOCFL 関連語彙ソース
  - 既定の取得先: `https://raw.githubusercontent.com/PSeitz/tocfl/main/tocfl_words.json`
  - upstream: [PSeitz/tocfl](https://github.com/PSeitz/tocfl)
  - upstream は、当時の公式 TOCFL サイトから案内された 2022 年の語彙表を基にしています。確認日時点で upstream のリポジトリ直下にライセンスファイルはありません。生成物を公開する前に、参照元を含む適用条件を確認してください。
- TBCL
  - 任意入力: `TBCL_SOURCE_PATH` / `TBCL_SOURCE_URL`
  - 公式サイト: [臺灣華語文能力基準 TBCL](https://bcoct.naer.edu.tw/TBCL/)
  - 2026年改訂版の公式参照先は [華語文分級標準查詢系統](https://bcoct.naer.edu.tw/MTSS/) です。公式サイトには國家教育研究院の著作権表示があります。再配布時は使用した版の条件を確認してください。
- MJdic
  - 既定の取得先: `https://raw.githubusercontent.com/code4fukui/MJdic/main/cedict_ts.csv`
  - upstream: [code4fukui/MJdic](https://github.com/code4fukui/MJdic)
  - MJdic の [LICENSE](https://raw.githubusercontent.com/code4fukui/MJdic/main/LICENSE) は MIT です。[README](https://raw.githubusercontent.com/code4fukui/MJdic/main/README.md) には、辞書データは CC BY-SA の CC-CEDICT 由来であり、日本語訳は DeepLAPI を使って追加したと記載されています。
- CC-CEDICT
  - 現行配布版の表示は CC BY-SA 4.0 です。[公式 wiki](https://cc-cedict.org/wiki/start) · [現行データの配布ページ](https://www.mdbg.net/chinese/dictionary?page=cedict)
  - 本プロジェクトが取得する MJdic の CSV は、同リポジトリで 2024 年に更新されたスナップショットです。再配布時は MJdic の CSV が元にした CC-CEDICT の版と、その版のライセンスを確認してください。[CSV の更新履歴](https://github.com/code4fukui/MJdic/commits/main/cedict_ts.csv)

## Redistribution Caution

ローカル実行用のデータは利用者が各自取得・生成します。次の形で再配布や公開提供をする場合は、使用したデータソースの条件を確認してください。

- 生成された `data/vocabulary*.json`、`data/review-batches/*.json`、`public/wordlists/*.json` を GitHub、npm、Web サイト、アプリ配布物などへ含める
- `data/source-snapshots/*` や外部から取得した元データを再配布する
- 生成済み語彙を改変して別ライセンスで配布する
- 商用サービスや公開 API で生成済み語彙を提供する

再配布する場合は、少なくとも各データソースのライセンス、帰属表示、継承条件、利用条件、変更表示、無保証表示を利用者自身で確認してください。特に CC-CEDICT 由来データが含まれる場合は ShareAlike 条件に注意してください。

## Practical Guidance

- Public リポジトリには生成済み辞書データをコミットしないでください。
- `npm run setup:data` はローカル実行用の取得・生成コマンドとして扱ってください。
- 生成済み語彙を配布したい場合は、配布物に第三者データの帰属表示とライセンス情報を同梱し、必要に応じて権利者または専門家に確認してください。
- 外部ソースの URL、ライセンス、利用条件は変更される可能性があります。配布前に必ず最新の一次情報を確認してください。
