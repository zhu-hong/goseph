package main

import (
	"context"
	"embed"
	"log"
	goruntime "runtime"

	"github.com/gin-gonic/gin"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"

	api "goseph/api"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// Create an instance of the app structure
	app := NewApp()

	AppMenu := menu.NewMenu()
	CtrlMenu := AppMenu.AddSubmenu("Ctrl")
	CtrlMenu.AddText("Quit", keys.CmdOrCtrl("q"), func(cd *menu.CallbackData) {
		runtime.Quit(app.ctx)
	})

	// Create application with options
	err := wails.Run(&options.App{
		Title:     "goseph",
		Width:     1024,
		Height:    768,
		MinWidth:  375,
		MinHeight: 667,
		// Windows 使用无边框窗口 + 前端自绘标题栏，避免 Win10 毛玻璃下标题栏黑块；
		// macOS 保持原生标题栏。
		Frameless: goruntime.GOOS == "windows",
		Bind: []interface{}{
			app,
		},
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		OnStartup: func(ctx context.Context) {
			gin.SetMode(gin.ReleaseMode)
			engine := gin.Default()
			engine.SetTrustedProxies(nil)
			api.RunService(assets, engine)

			app.startup(ctx)
		},
		Windows: &windows.Options{
			WebviewIsTransparent: true,
			WindowIsTranslucent:  true,
			BackdropType:         windows.Acrylic,
			Theme:                windows.SystemDefault,
		},
		Mac: &mac.Options{
			TitleBar:             mac.TitleBarHiddenInset(),
			Appearance:           mac.DefaultAppearance,
			WebviewIsTransparent: true,
			WindowIsTranslucent:  true,
		},
	})

	if err != nil {
		log.Fatal(err.Error())
	}
}
