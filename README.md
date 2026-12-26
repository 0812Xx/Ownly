# OWNLY・像素小島生活

一款在瀏覽器遊玩的像素風小島生活模擬遊戲。你可以親手繪製居民、為他們設定性格與身高，然後看著他們在島上自主生活、交談、交朋友，慢慢發展出各自的關係與故事。

## 立即遊玩

**遊戲網址：https://0812xx.github.io/Ownly/**

無需安裝，用電腦、平板或手機瀏覽器打開即可遊玩。介面會按裝置寬度自動調整，手機窄屏亦可正常操作。

## 玩法簡介

1. 進入世界後，先創造你的分身，或直接創造其他居民。
2. 在繪圖器中畫出居民的樣子，再設定名稱、性格、身高等資料。
3. 居民會在島上自主活動：散步、交談、進入建築、與其他居民互動。
4. 你可以買食物餵他們、建造建築、擴建地形，觀察他們的關係變化。
5. 離開遊戲後，島上的生活仍會按時間推進，回來時可以查看日誌了解發生了甚麼。

## 主要功能

- **自訂居民**：像素繪圖器支援圖層、對稱繪畫、復原／重做、縮放與自訂畫布大小；可精準設定身高（厘米），並與其他居民同框對比。
- **性格與關係**：居民有各自的性格傾向，會自主交談、成為朋友，甚至發展成戀人；關係變化會記錄在日誌中。
- **商店與餵食**：用島幣購買食物與道具，可投放在島上，或直接餵給居民。
- **建築系統**：放置預設建築，亦可繪製自訂建築與裝飾、佈置室內場景；居民會走進建築內活動。
- **地形編輯**：沿海岸填海造地或挖走土地，逐步擴大你的小島。
- **平行島**：把居民分組到不同的平行世界，各自生活，互不干擾。
- **多存檔**：支援多個存檔槽，可匯出與匯入存檔；居民、建築與室內佈置亦可匯出為 `.ownly` 檔案分享。
- **日夜與音效**：遊戲時間跟隨現實時鐘，有日夜光影變化、背景音樂與操作音效。

## 存檔說明

存檔保存在瀏覽器的本機儲存（localStorage）中，不會上傳到任何伺服器。清除瀏覽器資料會刪除存檔，建議定期在遊戲內的存檔管理中匯出備份。

## 本地運行

下載本項目後，直接用瀏覽器打開 `index.html` 即可離線遊玩，不需要伺服器或網絡連線（字體、音樂與音效都在 `assets/` 內）。

## 項目結構

```
index.html      遊戲頁面
style.css       介面樣式
app.js          打包後的遊戲程式（自動生成，請勿手改）
src/            JavaScript 源碼，按功能拆成 15 個模組
tools/build.py  打包工具：把 src/ 模組合併成 app.js
assets/         字體、音樂與音效
```

修改源碼後，在項目根目錄執行以下指令重新打包：

```
python3 tools/build.py
```

模組清單與修改規則見 [`src/README.md`](src/README.md)。

## 製作

- 遊戲製作：X
- 共同開發：Zec（Muse）
- 製作方式：Vibe Coding

目前仍在開發中，功能會持續更新。

## Credits 鳴謝

感謝以下創作者分享他們的作品，讓小島有音樂、音效與字體。Thank you!

- **背景音樂**：「[Relaxing Happy Gaming Music - loopable - WORLD 1](https://pixabay.com/music/ambient-relaxing-happy-gaming-music-loopable-world-1-234942/)」by JoelFazhari，來自 [Pixabay](https://pixabay.com/)。感謝這首輕鬆愉快的循環音樂，陪伴島上的日常。
- **音效**：[Crisp Cozy Free](https://anipixels.itch.io/crisp-cozy-free) by Anipixels。感謝這套溫暖可愛的介面音效，讓每一次點擊都有回應。
- **標題字體**：[Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) by CodeMan38（SIL Open Font License，授權文件見 `assets/font/`）。感謝這款像素字體，為標題帶來復古遊戲感。
- **中文字體**：[Noto Sans TC](https://fonts.google.com/specimen/Noto+Sans+TC)（SIL Open Font License，授權文件見 `assets/font/`）。感謝這款清晰易讀的字體，承載遊戲內的中文文字。
