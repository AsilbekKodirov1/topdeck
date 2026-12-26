import { DynamicIsland } from "./components/DynamicIsland";
import { useSettings } from "./hooks/useSettings";

export function App() {
  const { settings, updateSettings } = useSettings();

  return (
    <main className="h-screen w-screen overflow-hidden bg-transparent">
      <DynamicIsland settings={settings} onUpdateSettings={updateSettings} />
    </main>
  );
}

export default App;
