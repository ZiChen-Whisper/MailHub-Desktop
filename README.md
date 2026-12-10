# MailHub Desktop · 邮汇

在自己的电脑上统一收发多个邮箱的邮件。程序打开默认浏览器，邮件服务只监听本机回环地址。Windows 和 macOS 使用同一个前端。

## 下载与启动

在 [Releases](https://github.com/ZiChen-Whisper/MailHub-Desktop/releases) 下载对应的 ZIP，完整解压后双击启动文件。安装包自带运行时，使用者无需安装 Node.js、.NET 或数据库。

| 电脑 | 下载包 | 启动文件 |
| --- | --- | --- |
| Windows 11，Intel 或 AMD 64 位 | MailHub-Windows-x64.zip | MailHub.Host.exe |
| Mac，Apple 芯片 | MailHub-macOS-arm64.zip | MailHub.command |
| Mac，Intel 芯片 | MailHub-macOS-x64.zip | MailHub.command |

首次启动后创建本地用户，在「管理邮箱」选择「添加邮箱」。QQ、网易邮箱需要先在服务商设置中启用 IMAP/SMTP 并生成授权码。也可以双击同一目录中的 Demo 启动文件，使用合成邮件体验。Gmail 的 OAuth 连接需要单独配置 Google 客户端。

关闭程序的终端窗口即可停止服务。新版可以解压到新目录。新安装的用户数据在 Windows 的 `%LOCALAPPDATA%\MailHub` 或 Mac 的 `~/Library/Application Support/MailHub/`。旧 Windows 便携版如在程序旁有 `.local/mailhub`，请先备份并保留这个目录，再在原位置更新程序。真实邮箱与演示使用各自的数据目录。

发布包未使用开发者证书签名，macOS 也未进行 Apple 公证。可以用 Release 中的 SHA256SUMS.txt 核对文件。邮件正文在独立预览区域中显示，保留常见表格、文字样式和内嵌图片；外部图片默认不加载。

## 从源码构建

安装 Node.js 24.20（24.x）、npm 11.9 或更高的 11.x、.NET SDK 10.0.404（或兼容补丁版）和 Python 3。然后在仓库根目录运行：

```sh
npm ci
npm run build
dotnet build backend/MailHub.slnx
dotnet run --project backend/src/MailHub.Host -- --demo
```

使用 `python3 tools/package-desktop.py win-x64` 生成 Windows 压缩包，macOS 对应参数为 `osx-arm64` 或 `osx-x64`，输出在 `artifacts/`。Windows 可使用 `py -3` 运行同一个脚本。

## 测试

```sh
npm run typecheck
npm run lint
npm test
dotnet test backend/MailHub.slnx
npm run test:e2e
```

浏览器端到端测试需要 Chrome 和 Edge。通过 `MAILHUB_BROWSER_EXECUTABLE` 可指定单个 Chromium 浏览器。要验证已解压的发布包，设置 `MAILHUB_E2E_HOST` 为可执行文件的绝对路径，`MAILHUB_E2E_ROOT` 为包含 wwwroot 的目录。测试创建独立的合成邮箱。

## 许可证

项目源码使用 [Apache License 2.0](LICENSE)。项目来源见 [NOTICE](NOTICE)，第三方依赖、品牌和图片的权利说明见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
