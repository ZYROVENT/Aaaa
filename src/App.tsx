import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FpsGameEngine } from './game/engine';
import {
  ClanInfo,
  CosmeticLoadout,
  createInitialWeaponStates,
  DEFAULT_COSMETICS,
  DEFAULT_LOADOUT,
  DifficultyId,
  GameModeId,
  HudSnapshot,
  LoadoutSelection,
  MapId,
  RoomCapacity,
  RoomSummary,
  TimeOfDayPreset,
  WeaponCategory,
  WeaponId,
  WeatherPreset,
} from './game/types';
import {
  DEFAULT_LOCAL_ROOMS,
  getActiveClan,
  loadClansState,
  saveClansState,
  StoredClansState,
} from './game/clans';
import {
  createOnlineRoom,
  fetchOnlineRooms,
  MultiplayerSession,
} from './game/multiplayerClient';
import { sanitizeTeamSkins, TeamSkins } from './game/remotePlayer';
import { CustomMapBlueprint, loadSavedCustomMap } from './game/mapBlueprints';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud, MobileControlHandlers } from './components/GameHud';
import { GameModal } from './components/GameModal';
import { TeamSelectModal } from './components/TeamSelectModal';
import {
  GameSettings,
  loadSavedSettings,
  saveSettings,
  SettingsModal,
} from './components/SettingsModal';
import { ShopSection, WeaponShopModal } from './components/WeaponShopModal';
import { MapEditor } from './components/MapEditor';
import { ClanModal } from './components/ClanModal';
import { SocialModal } from './components/SocialModal';
import { LoginScreen } from './components/LoginScreen';
import { CustomizePanel } from './components/CustomizePanel';
import {
  acceptClanInvite,
  AuthSession,
  ClanInvite,
  declineClanInvite,
  fetchClanInvites,
  loadSession,
  refreshProfile,
  saveProfile,
  saveSession,
} from './game/auth';

const PLAYER_NAME_KEY = 'justice_rivals_player_name_v1';

function loadPlayerName(): string {
  try {
    const saved = window.localStorage.getItem(PLAYER_NAME_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 20);
  } catch {
    // ignore storage errors
  }
  return 'Operador';
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'ciudad',
  mapId: 'justice_city',
  difficulty: 'veteran',
  roomName: DEFAULT_LOCAL_ROOMS[0].name,
  maxPlayers: 16,
  clanTag: null,
  clanColor: null,
  pointerLocked: false,
  pointerLockFailed: false,
  health: 100,
  maxHealth: 100,
  armor: 100,
  maxArmor: 100,
  money: 1600,
  score: 0,
  bestScore: 0,
  round: 1,
  maxRounds: 5,
  ctScore: 0,
  tScore: 0,
  ctAlive: 5,
  tAlive: 5,
  combo: 0,
  kills: 0,
  deaths: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  activeWeapon: DEFAULT_LOADOUT.primary,
  loadout: { ...DEFAULT_LOADOUT },
  cosmetics: { ...DEFAULT_COSMETICS },
  ownedWeapons: [
    DEFAULT_LOADOUT.primary,
    DEFAULT_LOADOUT.secondary,
    DEFAULT_LOADOUT.melee,
  ],
  shopOpen: false,
  weapons: createInitialWeaponStates(),
  isReloading: false,
  reloadProgress: 0,
  isAds: false,
  isScoped: false,
  isSprinting: false,
  isSliding: false,
  isCrouching: false,
  playerTeam: 'ct',
  playerCriminalPhase: 'civilian',
  wantedCooldown: 0,
  grenadeEquipped: false,
  c4Equipped: false,
  grenades: 1,
  maxGrenades: 2,
  showScoreboard: false,
  crosshairSpread: 12,
  hitMarkerType: 'none',
  damageIndicatorAngle: null,
  damageFlash: 0,
  roundBanner: null,
  roundSubBanner: null,
  killCallout: null,
  radarBlips: [],
  killFeed: [],
  scoreboard: [],
  nearbyVehiclePrompt: null,
  activeVehicle: null,
  nearbyHeist: null,
  nearbyElevator: null,
  heistBankTotal: 0,
  openWorldRespawnTimer: 0,
  muted: false,
  sensitivity: 1.0,
  isSoftwareGl: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  if (typeof uaData?.mobile === 'boolean') return uaData.mobile;
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(navigator.userAgent)) {
    return true;
  }
  return (window.matchMedia?.('(pointer: coarse)').matches ?? false) && (navigator.maxTouchPoints ?? 0) > 0;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FpsGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedMode, setSelectedMode] = useState<GameModeId>('ciudad');
  const [selectedTeam, setSelectedTeam] = useState<'ct' | 't'>('ct');
  const [selectedMap, setSelectedMap] = useState<MapId>('justice_city');
  const [selectedRoomId, setSelectedRoomId] = useState<string>(DEFAULT_LOCAL_ROOMS[0].id);
  const [roomCapacity, setRoomCapacity] = useState<RoomCapacity>(16);
  const [roomSource, setRoomSource] = useState<'online' | 'local'>('online');
  const [onlineRooms, setOnlineRooms] = useState<RoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [isJoiningOnline, setIsJoiningOnline] = useState(false);
  const [isConfirmingTeam, setIsConfirmingTeam] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const onlineRoomIdRef = useRef<string | null>(null);
  const onlineAssignedTeamRef = useRef<'ct' | 't' | null>(null);
  const [playerName, setPlayerName] = useState<string>(loadPlayerName);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>('veteran');
  const [selectedLoadout, setSelectedLoadout] = useState<LoadoutSelection>({ ...DEFAULT_LOADOUT });
  // Cada bando tiene su propia skin; el panel siempre edita la del equipo activo
  const [teamSkins, setTeamSkins] = useState<TeamSkins>(() => ({
    ct: { ...DEFAULT_COSMETICS },
    t: { ...DEFAULT_COSMETICS },
  }));
  const selectedCosmetics = teamSkins[selectedTeam];
  const [clansState, setClansState] = useState<StoredClansState>(() => loadClansState());
  const [clanModalOpen, setClanModalOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(false);
  const [armoryOpen, setArmoryOpen] = useState(false);
  const [armorySection, setArmorySection] = useState<ShopSection>('primary');
  const [editorOpen, setEditorOpen] = useState(false);
  const [customMap, setCustomMap] = useState<CustomMapBlueprint | null>(() => loadSavedCustomMap());
  const [mobileControls, setMobileControls] = useState<boolean>(detectTouchDevice);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [gameSettings, setGameSettings] = useState<GameSettings>(loadSavedSettings);
  const mobileSlotRef = useRef<1 | 2 | 3>(1);
  const [contextLost, setContextLost] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [loginOpen, setLoginOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [invites, setInvites] = useState<ClanInvite[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const activeClan = useMemo(() => getActiveClan(clansState), [clansState]);
  const selectedRoomName = useMemo(() => {
    const pool = roomSource === 'online' && onlineRooms.length > 0 ? onlineRooms : DEFAULT_LOCAL_ROOMS;
    const found = pool.find((r) => r.id === selectedRoomId);
    return found ? `${found.name.split('(')[0].trim()} (${roomCapacity}J)` : `Sala Ciudad (${roomCapacity}J)`;
  }, [onlineRooms, roomCapacity, roomSource, selectedRoomId]);

  const refreshOnlineData = useCallback(async () => {
    setRoomsLoading(true);
    try {
      const rooms = await fetchOnlineRooms().catch(() => []);
      if (rooms.length > 0) {
        setOnlineRooms(rooms);
        setSelectedRoomId((prev) =>
          rooms.some((r) => r.id === prev) ? prev : rooms[0].id
        );
      }
    } finally {
      setRoomsLoading(false);
    }
  }, []);

  const applySession = useCallback((next: AuthSession | null) => {
    setSession(next);
    saveSession(next);
    if (!next) {
      setInvites([]);
      return;
    }
    const cosmetics = next.profile.cosmetics;
    if (cosmetics) {
      const skins = sanitizeTeamSkins(cosmetics);
      setTeamSkins(skins);
      engineRef.current?.setCosmetics(skins.ct);
    }
    const loadout = next.profile.loadout;
    if (loadout) {
      setSelectedLoadout((prev) => ({
        primary: (loadout.primary as WeaponId) ?? prev.primary,
        secondary: (loadout.secondary as WeaponId) ?? prev.secondary,
        melee: (loadout.melee as WeaponId) ?? prev.melee,
      }));
    }
  }, []);

  useEffect(() => {
    void refreshOnlineData();
  }, [refreshOnlineData]);

  // Revalida el token guardado y trae la skin real de la cuenta
  useEffect(() => {
    const stored = loadSession();
    if (!stored) return;
    let cancelled = false;
    refreshProfile(stored.accessToken)
      .then((fresh) => {
        if (!cancelled) applySession(fresh);
      })
      .catch(() => {
        // Token vencido: se sigue como invitado sin skin guardada
      });
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  // Invitaciones de clan pendientes
  useEffect(() => {
    if (!session) {
      setInvites([]);
      return;
    }
    let cancelled = false;
    fetchClanInvites(session.accessToken)
      .then((list) => {
        if (!cancelled) setInvites(list);
      })
      .catch(() => {
        // sin conexión: se conserva la lista actual
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    engineRef.current?.setRenderingSuspended(editorOpen);
  }, [editorOpen]);

  useEffect(() => {
    const onFirstTouch = () => {
      setMobileControls(true);
    };
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new FpsGameEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engine.applyGameSettings(loadSavedSettings());
    engineRef.current = engine;

    const canvas = mount.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const mobileHandlers = useMemo<MobileControlHandlers>(
    () => ({
      onMove: (x, z, sprint) => engineRef.current?.setVirtualMove(x, z, sprint),
      onThrottle: (val) => engineRef.current?.setVirtualThrottle(val),
      onLook: (dx, dy) => engineRef.current?.addTouchLook(dx, dy),
      onFire: (held) => engineRef.current?.setVirtualFire(held),
      onAds: (held) => engineRef.current?.setVirtualAds(held),
      onToggleCrouch: () => {
        engineRef.current?.toggleVirtualCrouch();
      },
      onJump: () => engineRef.current?.triggerVirtualJump(),
      onSiren: () => engineRef.current?.triggerVehicleSiren(),
      onSlide: () => engineRef.current?.triggerVirtualSlide(),
      onReload: () => engineRef.current?.triggerVirtualReload(),
      onGrenade: () => engineRef.current?.triggerVirtualGrenade(),
      onMedkit: () => engineRef.current?.toggleMedkitEquip(),
      onCycleWeapon: () => {
        const next = ((mobileSlotRef.current % 3) + 1) as 1 | 2 | 3;
        mobileSlotRef.current = next;
        engineRef.current?.switchWeaponSlot(next);
      },
      onMelee: () => engineRef.current?.triggerVirtualMelee(),
      onInspect: () => engineRef.current?.triggerVirtualInspect(),
      onDefuse: (held) => engineRef.current?.setVirtualDefuse(held),
      onVehicleInteract: () => engineRef.current?.triggerVirtualVehicleInteract(),
      onAscend: (held) => engineRef.current?.setVirtualAscend(held),
      onDescend: (held) => engineRef.current?.setVirtualDescend(held),
      onHorn: () => engineRef.current?.triggerHorn(),
      onIgnition: (held) => engineRef.current?.setVirtualIgnition(held),
      onRefuel: (held) => engineRef.current?.setVirtualRefuel(held),
    }),
    []
  );

  const handleChangePlayerName = (val: string) => {
    const clean = val.slice(0, 20);
    setPlayerName(clean);
    try {
      window.localStorage.setItem(PLAYER_NAME_KEY, clean);
    } catch {
      // ignore
    }
  };

  const handleCreateOnlineRoom = async (rawName: string) => {
    setJoinError(null);
    try {
      const created = await createOnlineRoom({
        name: rawName.trim() || `Sala ${playerName.trim() || 'Táctica'}`,
        mode: selectedMode,
        mapId: selectedMap,
        maxPlayers: roomCapacity,
        customBlueprint: selectedMap === 'custom' ? customMap : null,
      });
      setOnlineRooms((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      setSelectedRoomId(created.id);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'No se pudo crear la sala online.');
    }
  };

  const handleStart = async () => {
    setJoinError(null);
    setArmoryOpen(false);
    setClanModalOpen(false);

    if (roomSource === 'online') {
      setIsJoiningOnline(true);
      const mpSession = new MultiplayerSession();
      const account = session;

      mpSession.subscribe((ev) => {
        if (ev.type === 'clan_invited') {
          setToast(`[${ev.clanTag ?? 'CLAN'}] ${ev.fromName} te invitó a su clan`);
          if (account) void fetchClanInvites(account.accessToken).then(setInvites).catch(() => {});
        } else if (ev.type === 'clan_invite_sent') {
          setToast(`Invitación enviada a ${ev.toName}`);
        } else if (ev.type === 'clan_invite_failed') {
          setToast(ev.message);
        }
      });

      try {
        const cleanName =
          session?.profile.display_name?.trim() || playerName.trim() || 'Operador';
        const joined = await mpSession.connectAndJoin({
          roomId: selectedRoomId,
          name: cleanName,
          team: selectedTeam,
          clanTag: activeClan?.tag ?? session?.profile.clan?.tag ?? null,
          weapon: selectedLoadout.primary,
          cosmetics: selectedCosmetics,
          accessToken: session?.accessToken ?? null,
        });
        onlineRoomIdRef.current = joined.room.id;
        onlineAssignedTeamRef.current = joined.self.team;
        engineRef.current?.enterRoomTeamSelect(
          joined.room.mode,
          selectedDifficulty,
          selectedLoadout,
          joined.room.mapId,
          selectedCosmetics,
          joined.customBlueprint ?? (joined.room.mapId === 'custom' ? customMap ?? undefined : undefined),
          joined.room.maxPlayers,
          joined.room.name,
          activeClan?.tag ?? null,
          activeClan?.color ?? null,
          { session: mpSession, joined, playerName: cleanName }
        );
      } catch (err) {
        mpSession.disconnect();
        setJoinError(
          err instanceof Error
            ? `${err.message} (Si el servidor estaba dormido, reintenta en unos segundos o usa Solo Bots).`
            : 'No se pudo conectar a la sala online.'
        );
      } finally {
        setIsJoiningOnline(false);
      }
      return;
    }

    onlineRoomIdRef.current = null;
    onlineAssignedTeamRef.current = null;
    const cleanName =
      session?.profile.display_name?.trim() || playerName.trim() || 'Operador';

    engineRef.current?.enterRoomTeamSelect(
      selectedMode,
      selectedDifficulty,
      selectedLoadout,
      selectedMap,
      selectedCosmetics,
      selectedMap === 'custom' ? (customMap ?? undefined) : undefined,
      roomCapacity,
      selectedRoomName,
      activeClan?.tag ?? null,
      activeClan?.color ?? null,
      undefined,
      cleanName
    );
  };

  const handleConfirmTeamSelection = async (chosenTeam: 'ct' | 't') => {
    setSelectedTeam(chosenTeam);
    const chosenCosmetics = teamSkins[chosenTeam];

    // En modo online, si el jugador elige el otro bando respecto al asignado al conectar, reconecta con su bando elegido
    if (hud.isMultiplayer && onlineRoomIdRef.current && onlineAssignedTeamRef.current !== chosenTeam) {
      setIsConfirmingTeam(true);
      const mpSession = new MultiplayerSession();
      const account = session;
      mpSession.subscribe((ev) => {
        if (ev.type === 'clan_invited') {
          setToast(`[${ev.clanTag ?? 'CLAN'}] ${ev.fromName} te invitó a su clan`);
          if (account) void fetchClanInvites(account.accessToken).then(setInvites).catch(() => {});
        } else if (ev.type === 'clan_invite_sent') {
          setToast(`Invitación enviada a ${ev.toName}`);
        } else if (ev.type === 'clan_invite_failed') {
          setToast(ev.message);
        }
      });
      try {
        const cleanName =
          session?.profile.display_name?.trim() || playerName.trim() || 'Operador';
        const joined = await mpSession.connectAndJoin({
          roomId: onlineRoomIdRef.current,
          name: cleanName,
          team: chosenTeam,
          clanTag: activeClan?.tag ?? session?.profile.clan?.tag ?? null,
          weapon: selectedLoadout.primary,
          cosmetics: chosenCosmetics,
          accessToken: session?.accessToken ?? null,
        });
        onlineAssignedTeamRef.current = joined.self.team;
        engineRef.current?.confirmTeamSelection(joined.self.team, chosenCosmetics, {
          session: mpSession,
          joined,
          playerName: cleanName,
        });
      } catch {
        mpSession.disconnect();
        engineRef.current?.confirmTeamSelection(chosenTeam, chosenCosmetics);
      } finally {
        setIsConfirmingTeam(false);
      }
      return;
    }

    engineRef.current?.confirmTeamSelection(chosenTeam, chosenCosmetics);
  };

  const handleSaveCosmetics = async (next: CosmeticLoadout) => {
    const skins: TeamSkins = { ...teamSkins, [selectedTeam]: next };
    setTeamSkins(skins);
    engineRef.current?.setCosmetics(next);
    if (!session) {
      setCustomizeOpen(false);
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await saveProfile(session.accessToken, { cosmetics: skins });
      // La skin elegida manda en local aunque la base aún no conozca algún campo
      applySession({ ...updated, profile: { ...updated.profile, cosmetics: skins } });
      setToast(`Skin de ${selectedTeam === 'ct' ? 'policía' : 'malandros'} guardada`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'No se pudo guardar la skin');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAcceptInvite = async (inviteId: string) => {
    if (!session) return;
    try {
      const updated = await acceptClanInvite(session.accessToken, inviteId);
      applySession(updated);
      const clan = updated.profile.clan;
      if (clan) {
        setClansState((prev) => {
          const exists = prev.clans.find((c) => c.id === clan.id);
          const joinedClan: ClanInfo = {
            id: clan.id,
            name: clan.name,
            tag: clan.tag,
            color: clan.color || '#38BDF8',
            faction: clan.faction === 'ct' || clan.faction === 't' ? clan.faction : 'any',
            membersCount: 1,
            bankCash: 0,
            wins: 0,
          };
          const clans = exists ? prev.clans : [...prev.clans, joinedClan];
          const nextState: StoredClansState = { activeClanId: clan.id, clans };
          saveClansState(nextState);
          return nextState;
        });
      }
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      setToast(`Te uniste a [${clan?.tag ?? 'CLAN'}]`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'No se pudo aceptar la invitación');
    }
  };

  const handleDeclineInvite = async (inviteId: string) => {
    if (!session) return;
    try {
      await declineClanInvite(session.accessToken, inviteId);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      setToast('Invitación rechazada');
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'No se pudo rechazar la invitación');
    }
  };

  const handleSaveAndPlayCustomMap = (bp: CustomMapBlueprint) => {
    setCustomMap(bp);
    setSelectedMap('custom');
    setEditorOpen(false);
    setArmoryOpen(false);
    setClanModalOpen(false);
    engineRef.current?.setRenderingSuspended(false);
    engineRef.current?.startNewGame(
      selectedMode,
      selectedDifficulty,
      selectedLoadout,
      'custom',
      selectedCosmetics,
      bp,
      selectedTeam,
      roomCapacity,
      selectedRoomName,
      activeClan?.tag ?? null,
      activeClan?.color ?? null
    );
  };

  const handleSelectMap = (m: MapId) => {
    setSelectedMap(m);
    if (m === 'custom' && customMap) {
      engineRef.current?.setCustomMap(customMap);
    } else {
      engineRef.current?.setMap(m);
    }
  };

  const handleSelectRoom = (room: RoomSummary) => {
    setJoinError(null);
    setSelectedRoomId(room.id);
    setSelectedMode(room.mode);
    setRoomCapacity(room.maxPlayers);
    handleSelectMap(room.mapId);
  };

  const handleSelectCosmetic = (partial: Partial<CosmeticLoadout>) => {
    setTeamSkins((prev) => {
      const next: TeamSkins = {
        ...prev,
        [selectedTeam]: { ...prev[selectedTeam], ...partial },
      };
      engineRef.current?.setCosmetics(next[selectedTeam]);
      return next;
    });
  };

  const handleTeamChange = (team: 'ct' | 't') => {
    setSelectedTeam(team);
    engineRef.current?.setCosmetics(teamSkins[team]);
  };

  const handlePrematchWeaponSelect = (category: WeaponCategory, id: WeaponId) => {
    setSelectedLoadout((prev) => ({
      ...prev,
      [category]: id,
    }));
  };

  const handleUpdateEnvironment = (patch: { weather?: WeatherPreset; timeOfDay?: TimeOfDayPreset }) => {
    setGameSettings((prev) => {
      const next: GameSettings = { ...prev, ...patch };
      saveSettings(next);
      engineRef.current?.applyGameSettings(next);
      return next;
    });
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#080b10]">
      {/* Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080b10] text-slate-200">
          <div className="text-center p-6">
            <h2 className="font-display text-2xl font-bold text-white mb-2">
              Contexto WebGL suspendido
            </h2>
            <p className="text-sm text-slate-400">
              Esperando restauración del acelerador gráfico...
            </p>
          </div>
        </div>
      )}

      {hud.phase === 'title' && !editorOpen && (
        <TitleOverlay
          mode={selectedMode}
          difficulty={selectedDifficulty}
          mapId={selectedMap}
          selectedRoomId={selectedRoomId}
          roomCapacity={roomCapacity}
          roomSource={roomSource}
          onlineRooms={onlineRooms}
          roomsLoading={roomsLoading}
          isJoiningOnline={isJoiningOnline}
          joinError={joinError}
          playerName={playerName}
          isAdmin={Boolean(session?.isAdmin)}
          accountName={session?.profile.display_name ?? null}
          accountLevel={session?.profile.level ?? null}
          invitesCount={invites.length}
          onOpenLogin={() => setLoginOpen(true)}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onLogout={() => {
            applySession(null);
            setToast('Sesión cerrada');
          }}
          activeClan={activeClan}
          hasCustomMap={customMap !== null}
          customMapName={customMap?.name}
          loadout={selectedLoadout}
          cosmetics={selectedCosmetics}
          bestScore={hud.bestScore}
          muted={hud.muted}
          onChangePlayerName={handleChangePlayerName}
          onChangeRoomSource={(src) => {
            setJoinError(null);
            setRoomSource(src);
            if (src === 'online') {
              void refreshOnlineData();
            } else {
              setSelectedRoomId(DEFAULT_LOCAL_ROOMS[0].id);
            }
          }}
          onRefreshOnlineRooms={() => {
            void refreshOnlineData();
          }}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onSelectMode={setSelectedMode}
          onSelectDifficulty={setSelectedDifficulty}
          onSelectMap={handleSelectMap}
          weather={gameSettings.weather}
          timeOfDay={gameSettings.timeOfDay}
          onSelectWeather={(w) => handleUpdateEnvironment({ weather: w })}
          onSelectTimeOfDay={(tod) => handleUpdateEnvironment({ timeOfDay: tod })}
          onSelectRoom={handleSelectRoom}
          onSelectRoomCapacity={setRoomCapacity}
          onOpenClans={() => setClanModalOpen(true)}
          onOpenSocial={() => setSocialOpen(true)}
          onOpenArmory={() => {
            setArmorySection('primary');
            setArmoryOpen(true);
          }}
          onOpenCosmetics={() => {
            setArmorySection('cosmetics');
            setArmoryOpen(true);
          }}
          onOpenMapEditor={() => {
            if (!session?.isAdmin) {
              setToast('El Editor 3D es solo para administradores.');
              return;
            }
            setArmoryOpen(false);
            setClanModalOpen(false);
            setEditorOpen(true);
          }}
          onStart={() => {
            void handleStart();
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud.phase === 'title' && clanModalOpen && (
        <ClanModal
          clans={clansState.clans}
          activeClanId={clansState.activeClanId}
          isLoggedIn={Boolean(session)}
          invites={invites}
          onAcceptInvite={(id) => {
            void handleAcceptInvite(id);
          }}
          onDeclineInvite={(id) => {
            void handleDeclineInvite(id);
          }}
          onOpenLogin={() => setLoginOpen(true)}
          onLeaveClan={() => {
            const next: StoredClansState = { ...clansState, activeClanId: null };
            saveClansState(next);
            setClansState(next);
          }}
          onClose={() => setClanModalOpen(false)}
        />
      )}

      {editorOpen && (
        <MapEditor
          initialBlueprint={customMap}
          onClose={() => {
            const latest = loadSavedCustomMap();
            if (latest) {
              setCustomMap(latest);
              if (selectedMap === 'custom') {
                engineRef.current?.setCustomMap(latest);
              }
            }
            setEditorOpen(false);
          }}
          onSaveAndPlay={handleSaveAndPlayCustomMap}
        />
      )}

      {hud.phase === 'title' && armoryOpen && (
        <WeaponShopModal
          mode="prematch"
          loadout={selectedLoadout}
          cosmetics={selectedCosmetics}
          initialSection={armorySection}
          onSelectPrematchWeapon={handlePrematchWeaponSelect}
          onSelectCosmetic={handleSelectCosmetic}
          onClose={() => setArmoryOpen(false)}
          onStartMatch={() => {
            void handleStart();
          }}
        />
      )}

      {hud.phase === 'team_select' && (
        <TeamSelectModal
          hud={hud}
          isJoiningTeam={isConfirmingTeam}
          onSelectTeam={(t) => {
            void handleConfirmTeamSelection(t);
          }}
          onReturnTitle={() => {
            engineRef.current?.returnToTitle();
            void refreshOnlineData();
          }}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          mobileControls={mobileControls}
          mobileHandlers={mobileHandlers}
          onSwitchSlot={(slot) => engineRef.current?.switchWeaponSlot(slot)}
          onToggleScoreboard={() => engineRef.current?.setScoreboardVisible(!hud.showScoreboard)}
          onOpenMapMenu={() => engineRef.current?.pauseGame()}
          onToggleShop={() => engineRef.current?.toggleShop()}
          onLockPointer={() => engineRef.current?.requestLock()}
          onCutWire={(wire) => engineRef.current?.cutDefuseWire(wire)}
          onTurnSafeDial={(delta) => engineRef.current?.turnSafeDial(delta)}
          onAttemptSafePin={() => engineRef.current?.attemptSafePin()}
          onCancelSafeCrack={() => engineRef.current?.cancelSafeCrack()}
          onSelectElevatorFloor={(elevId, floorIdx) =>
            engineRef.current?.selectElevatorFloor(elevId, floorIdx)
          }
        />
      )}

      {hud.phase === 'playing' && hud.shopOpen && (
        <WeaponShopModal
          mode="shop"
          loadout={hud.loadout}
          cosmetics={hud.cosmetics}
          money={hud.money}
          armor={hud.armor}
          maxArmor={hud.maxArmor}
          ownedWeapons={hud.ownedWeapons}
          onSelectCosmetic={handleSelectCosmetic}
          onBuyWeapon={(id) => engineRef.current?.buyWeapon(id)}
          onBuyArmor={() => engineRef.current?.buyArmor()}
          onBuyAmmo={() => engineRef.current?.buyAmmo()}
          onClose={() => engineRef.current?.toggleShop(false)}
        />
      )}

      {socialOpen && session && (
        <SocialModal
          token={session.accessToken}
          clan={
            session.profile.clan
              ? { ...session.profile.clan, color: session.profile.clan.color ?? '#38BDF8' }
              : null
          }
          onClose={() => setSocialOpen(false)}
          onClanChanged={() => {
            refreshProfile(session.accessToken)
              .then((fresh) => applySession(fresh))
              .catch(() => undefined);
          }}
        />
      )}

      {loginOpen && (
        <LoginScreen
          onAuthenticated={(next) => {
            applySession(next);
            setLoginOpen(false);
            setToast(`Bienvenido, ${next.profile.display_name}`);
          }}
          onClose={() => setLoginOpen(false)}
        />
      )}

      {customizeOpen && (
        <CustomizePanel
          cosmetics={selectedCosmetics}
          team={selectedTeam}
          playerName={session?.profile.display_name ?? playerName}
          canSave={Boolean(session)}
          saving={savingProfile}
          onTeamChange={handleTeamChange}
          onSave={(next) => {
            void handleSaveCosmetics(next);
          }}
          onClose={() => setCustomizeOpen(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 bg-black/85 border border-white/15 rounded-sm text-xs text-white shadow-lg pointer-events-none">
          {toast}
        </div>
      )}

      {(hud.phase === 'paused' || hud.phase === 'gameover' || hud.phase === 'victory') && (
        <GameModal
          hud={hud}
          mobileControls={mobileControls}
          weather={gameSettings.weather}
          timeOfDay={gameSettings.timeOfDay}
          onSelectWeather={(w) => handleUpdateEnvironment({ weather: w })}
          onSelectTimeOfDay={(tod) => handleUpdateEnvironment({ timeOfDay: tod })}
          onToggleMobileControls={() => setMobileControls((v) => !v)}
          onOpenSettings={() => setSettingsOpen(true)}
          onSwitchTeam={() => engineRef.current?.openTeamSelectFromMatch()}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => {
            void handleStart();
          }}
          onReturnTitle={() => {
            engineRef.current?.returnToTitle();
            void refreshOnlineData();
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={gameSettings}
          mobileControls={mobileControls}
          onToggleMobileControls={() => setMobileControls((v) => !v)}
          onChange={(next) => {
            setGameSettings(next);
            engineRef.current?.applyGameSettings(next);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
