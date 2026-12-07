import { useState, type FormEvent } from "react"
import { invoke } from "@tauri-apps/api/core"
import { getCurrentWindow } from "@tauri-apps/api/window"
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "@/components/ui/menubar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"

export function App() {
  const [name, setName] = useState("World")
  const [greeting, setGreeting] = useState("")
  const [status, setStatus] = useState("Ready")

  async function greet(event: FormEvent) {
    event.preventDefault()
    setStatus("Invoking Rust command…")
    try {
      const answer = await invoke<string>("greet", { name })
      setGreeting(answer)
      setStatus('invoke("greet", { name }) → answered by Rust')
    } catch (err) {
      setGreeting("")
      setStatus(`greet failed: ${err}`)
    }
  }

  function onMenu(action: string) {
    setStatus(`Menu → ${action}`)
  }

  async function quit() {
    await getCurrentWindow().close()
  }

  return (
    <>
      <Menubar className="w-full rounded-none border-x-0 border-t-0 px-2">
        <MenubarMenu>
          <MenubarTrigger>File</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => onMenu("New")}>
              New
              <MenubarShortcut>Ctrl+N</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={() => onMenu("Open…")}>
              Open…
              <MenubarShortcut>Ctrl+O</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={() => onMenu("Save")}>
              Save
              <MenubarShortcut>Ctrl+S</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={quit}>
              Quit
              <MenubarShortcut>Ctrl+Q</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
        <MenubarMenu>
          <MenubarTrigger>Help</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => onMenu("About")}>About</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>

      <main className="mx-auto max-w-xl space-y-6 p-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Tauri + React demo
          </h1>
          <p className="text-sm text-muted-foreground">
            Frontend: React 19 + Tailwind CSS 4 + shadcn/ui · Backend: Rust
            (Tauri 2)
          </p>
        </header>

        <Separator />

        <form className="space-y-4" onSubmit={greet}>
          <div className="space-y-2">
            <Label htmlFor="name">Your name</Label>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Type a name…"
            />
          </div>
          <Button type="submit">Greet from Rust</Button>
        </form>

        {greeting ? (
          <div className="space-y-1 rounded-lg border bg-muted/40 p-4 text-sm">
            <p className="font-medium">{greeting}</p>
            <p className="text-muted-foreground">{status}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{status}</p>
        )}
      </main>
    </>
  )
}

export default App