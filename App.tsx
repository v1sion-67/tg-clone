/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Sidebar } from "./components/Sidebar";
import { ChatWindow } from "./components/ChatWindow";
import { Auth } from "./components/Auth";
import { Settings } from "./components/Settings";
import { loadUser, saveUser, removeUser, loadToken, saveToken, removeToken, loadTheme, saveTheme } from "./lib/storage";

export default function App() {
  const [user, setUser] = React.useState<any>(null);
  const [token, setToken] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [activeChatId, setActiveChatId] = React.useState("1");
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [theme, setTheme] = React.useState("dark");

  React.useEffect(() => {
    const init = async () => {
      const savedUser = await loadUser();
      const savedToken = loadToken();
      const savedTheme = loadTheme();
      
      // Migration from localStorage to IndexedDB if needed
      const oldUser = localStorage.getItem("ultima_user");
      if (oldUser && !savedUser) {
        try {
          const parsed = JSON.parse(oldUser);
          await saveUser(parsed);
          setUser(parsed);
          localStorage.removeItem("ultima_user");
        } catch (e) {}
      } else if (savedUser) {
        setUser(savedUser);
        localStorage.removeItem("ultima_user"); // Clean up anyway
      }

      if (savedToken) setToken(savedToken);
      if (savedTheme) setTheme(savedTheme);
      setLoading(false);
    };
    init();
  }, []);

  const handleAuth = async (userData: any, userToken: string) => {
    setUser(userData);
    setToken(userToken);
    await saveUser(userData);
    saveToken(userToken);
  };

  const handleLogout = async () => {
    setUser(null);
    setToken(null);
    await removeUser();
    removeToken();
  };

  const handleSetTheme = (newTheme: string) => {
    setTheme(newTheme);
    saveTheme(newTheme);
  };

  const handleUpdateUser = async (updatedUser: any) => {
    setUser(updatedUser);
    await saveUser(updatedUser);
  };

  if (loading) return null;

  if (!user) {
    return <Auth onAuth={handleAuth} />;
  }

  return (
    <div className={`flex h-screen w-screen overflow-hidden bg-app-bg text-app-text theme-${theme}`}>
      <Sidebar 
        onLogout={handleLogout} 
        user={user} 
        activeChatId={activeChatId} 
        onSelectChat={setActiveChatId}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />
      <ChatWindow user={user} activeChatId={activeChatId} />
      
      {isSettingsOpen && (
        <Settings 
          onClose={() => setIsSettingsOpen(false)} 
          theme={theme} 
          setTheme={handleSetTheme} 
          user={user}
          onUpdateUser={handleUpdateUser}
        />
      )}
    </div>
  );
}
