# 像素荒野冒险

一款原创像素风 2D 俯视冒险小游戏。第一版目标是在手机浏览器里随时探索、成长、打怪、做任务和滑翔。

## 本地运行

```powershell
npm.cmd install
npm.cmd run dev
```

电脑打开终端里显示的地址。iPhone 和电脑在同一个 Wi-Fi 下时，用 Safari 打开局域网地址即可试玩。

## 构建

```powershell
npm.cmd run build
```

构建产物在 `dist`。

## 发布到 GitHub Pages

1. 在 GitHub 创建公开仓库，例如 `pixel-wild-adventure`。
2. 把这个本地仓库 push 到 GitHub 的 `main` 分支。
3. 在 GitHub 仓库的 `Settings -> Pages` 中，选择 `GitHub Actions` 作为 Pages 来源。
4. 等待 `Deploy to GitHub Pages` workflow 完成。
5. 打开 `https://<你的GitHub用户名>.github.io/<仓库名>/`。

Vite 会在 GitHub Actions 中根据仓库名自动设置 Pages 子路径。

## 操作

- 手机：左侧虚拟摇杆移动，右侧按钮使用剑、盾、弓、滑翔和互动。
- 键盘调试：WASD/方向键移动，J 攻击，K 举盾，L 射箭，Space 滑翔，E 互动，R 重置存档。

## 存档

游戏使用浏览器本地存储自动保存。你和弟弟在各自手机上会有独立进度。
