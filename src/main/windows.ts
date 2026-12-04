import { join } from 'path'
import { BrowserWindow, ipcMain, shell } from 'electron'
import { IPC } from '@shared/types/ipc'
import { isDirty } from '../data/quizStore'
import quizFile from '../data/quizFile'
import { showSaveDialog } from './dialogs'

let controlPanelWindow: BrowserWindow | null = null
let gameScreenWindow: BrowserWindow | null = null

export function getControlPanelWindow(): BrowserWindow | null {
  return controlPanelWindow
}

export function getGameScreenWindow(): BrowserWindow | null {
  return gameScreenWindow
}

export function createControlPanelWindow(): BrowserWindow {
  controlPanelWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    // Below this the runner's question list (between the fixed team, category
    // and preview columns) narrows past usefulness; 1366×768 is the smallest
    // common laptop screen, so the floor never exceeds a typical display.
    minWidth: 1366,
    minHeight: 720,
    title: 'TriviaCON — Control Panel',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/controlPanel.js'),
      sandbox: false
    }
  })

  controlPanelWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Guards against stray drag-drop (or any other renderer-initiated
  // navigation) hijacking the window — e.g. dragging an image in from a
  // browser can otherwise navigate the app away to that image's URL.
  controlPanelWindow.webContents.on('will-navigate', (e) => e.preventDefault())

  if (process.env['ELECTRON_RENDERER_URL']) {
    controlPanelWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/control-panel/`)
  } else {
    controlPanelWindow.loadFile(join(__dirname, '../renderer/control-panel/index.html'))
  }

  let forceClose = false

  controlPanelWindow.on('close', (e) => {
    if (forceClose || !isDirty()) return
    e.preventDefault()
    controlPanelWindow!.webContents.send(IPC.APP_CLOSE_REQUEST)
  })

  ipcMain.handle(IPC.APP_CLOSE_RESPOND, async (_, choice: 'save' | 'saveAs' | 'discard' | 'cancel') => {
    if (choice === 'cancel') return
    if (choice === 'save') {
      try { await quizFile.save() } catch { return }
    } else if (choice === 'saveAs') {
      const result = await showSaveDialog(controlPanelWindow, 'quiz', { filters: [{ name: 'TriviaCON Quiz', extensions: ['tcq'] }] })
      if (result.canceled || !result.filePath) return
      try { await quizFile.saveTo(result.filePath) } catch { return }
    }
    forceClose = true
    controlPanelWindow?.close()
  })

  controlPanelWindow.on('closed', () => {
    controlPanelWindow = null
    gameScreenWindow?.close()
  })

  return controlPanelWindow
}

export function createGameScreenWindow(): BrowserWindow {
  gameScreenWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    title: 'TriviaCON',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/gameScreen.js'),
      sandbox: false
    }
  })

  gameScreenWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  gameScreenWindow.webContents.on('will-navigate', (e) => e.preventDefault())

  if (process.env['ELECTRON_RENDERER_URL']) {
    gameScreenWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/game-screen/`)
  } else {
    gameScreenWindow.loadFile(join(__dirname, '../renderer/game-screen/index.html'))
  }

  gameScreenWindow.on('closed', () => {
    gameScreenWindow = null
  })

  return gameScreenWindow
}

export function toggleGameScreenFullscreen(): boolean {
  if (!gameScreenWindow) return false
  const next = !gameScreenWindow.isFullScreen()
  gameScreenWindow.setFullScreen(next)
  return next
}
