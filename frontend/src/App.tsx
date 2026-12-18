import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
const WorkspaceView = lazy(() => import('./WorkspaceView'));
import { OrbitControls, Stars, Float, Icosahedron, Sphere, Line } from '@react-three/drei';
import { Activity, Cpu, Radio, Network, Gauge, Boxes, Zap, Search, Bell, Play, Pause, RotateCcw, ChevronRight, Signal, Server, Waves, ShieldCheck, AlertTriangle, Power } from 'lucide-react';

type Device = { device_id: string; name: string; device_type: string; status: string; location: string; telemetry: Record<string, number>; health_score: number; dependency_state?: string; upstream_dependencies?: string[] };
type Overview = { device_count: number; online: number; offline: number; events_per_second: number; anomaly_count: number; simulation_running: boolean; scenario?: string; degraded?: number };

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const workspaces = [
  'Command Nexus','Universe Explorer','Industrial Twin','Smart City','Energy Grid','Agriculture','Smart Buildings','Environmental Lab','Transportation','Water Systems','Device Registry','Network Studio','Telemetry Engine','Anomaly Lab','Predictive Maintenance','Automation Studio','Edge Computing','Security Observatory','Reliability Lab','Data Science Lab','Dataset Generator','Digital Twin Studio','Infrastructure Simulator','Performance Lab','System Observatory'
];

type GraphNode = { id: string; label: string; kind: string; status: string; dependency_state?: string; location: string };
type GraphData = { nodes: GraphNode[]; edges: { source: string; target: string; kind: string }[] };

function WorldScene({ graph, onSelect, selected }: { graph: GraphData; onSelect: (id: string) => void; selected: string | null }) {
  const positions = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    graph.nodes.slice(0, 320).forEach((node, i) => {
      const angle = i * 2.39996;
      const radius = 1.1 + Math.sqrt(i + 1) * 0.32;
      map.set(node.id, [Math.cos(angle) * radius, Math.sin(i * 1.13) * 1.15, Math.sin(angle) * radius]);
    });
    return map;
  }, [graph.nodes]);
  const visibleNodes = graph.nodes.slice(0, 320);
  const visibleEdges = graph.edges.filter(edge => positions.has(edge.source) && positions.has(edge.target)).slice(0, 700);
  return <Canvas camera={{ position: [8, 6, 10], fov: 48 }} dpr={[1, 1.7]}>
    <color attach="background" args={['#070a16']} />
    <fog attach="fog" args={['#070a16', 13, 34]} />
    <ambientLight intensity={0.65} />
    <pointLight position={[5, 8, 5]} intensity={35} color="#62d9ff" />
    <pointLight position={[-7, -3, -5]} intensity={22} color="#8d63ff" />
    <Stars radius={70} depth={45} count={1600} factor={3} saturation={0.3} fade speed={0.4} />
    <Float speed={1.1} rotationIntensity={0.08} floatIntensity={0.2}>
      <Icosahedron args={[0.9, 2]}>
        <meshStandardMaterial color="#172c55" emissive="#153d77" emissiveIntensity={1.4} metalness={0.8} roughness={0.22} wireframe />
      </Icosahedron>
      <Sphere args={[0.13, 24, 24]}><meshBasicMaterial color="#7deaff" /></Sphere>
    </Float>
    {visibleEdges.map((edge, i) => {
      const a = positions.get(edge.source)!;
      const b = positions.get(edge.target)!;
      return <Line key={edge.source + edge.target + i} points={[a, b]} color="#3979aa" transparent opacity={0.42} lineWidth={0.65} />;
    })}
    {visibleNodes.map((node, i) => {
      const position = positions.get(node.id)!;
      const active = selected === node.id;
      const color = node.dependency_state === 'degraded' ? '#ffc66e' : node.status === 'online' ? '#58dfff' : node.status === 'maintenance' ? '#b18aff' : '#ffad76';
      return <mesh key={node.id} position={position} onClick={event => { event.stopPropagation(); onSelect(node.id); }}>
        <sphereGeometry args={[active ? 0.105 : i % 9 === 0 ? 0.075 : 0.043, 12, 12]} />
        <meshStandardMaterial color={active ? '#ffffff' : color} emissive={color} emissiveIntensity={active ? 2.4 : 0.8} metalness={0.35} roughness={0.25} />
      </mesh>;
    })}
    <gridHelper args={[30, 60, '#1c4772', '#14213a']} position={[0, -2.7, 0]} />
    <OrbitControls enableDamping dampingFactor={0.06} minDistance={4} maxDistance={24} />
  </Canvas>;
}

function App() {
  const [active, setActive] = useState('Command Nexus');
  const [devices, setDevices] = useState<Device[]>([]);
  const [graph, setGraph] = useState<GraphData>({ nodes: [], edges: [] });
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [overview, setOverview] = useState<Overview>({ device_count: 0, online: 0, offline: 0, events_per_second: 0, anomaly_count: 0, simulation_running: false });
  const [running, setRunning] = useState(false);
  const [apiState, setApiState] = useState<'checking'|'online'|'offline'>('checking');
  const lastGraphEventRef = useRef<string | null>(null);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [scenario, setScenario] = useState('normal');

  async function refreshLight() {
    try {
      const [o, d] = await Promise.all([fetch(API + '/api/v1/overview'), fetch(API + '/api/v1/devices?limit=100')]);
      if (!o.ok || !d.ok) throw new Error('API unavailable');
      const overviewData = await o.json();
      setOverview(overviewData);
      setScenario(overviewData.scenario || 'normal');
      setDevices((await d.json()).items);
      setApiState('online');
    } catch { setApiState('offline'); }
  }
  async function refresh() {
    await refreshLight();
    try {
      const response = await fetch(API + '/api/v1/graph');
      if (!response.ok) throw new Error('Graph API unavailable');
      setGraph(await response.json());
    } catch { /* Keep the last valid graph snapshot during transient failures. */ }
  }
  useEffect(() => { refresh(); const id = setInterval(refreshLight, 2500); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (apiState !== 'online') return;
    const socketUrl = API.replace(/^http/, 'ws') + '/api/v1/stream';
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let retryDelay = 1000;
    let disposed = false;
    const connect = () => {
      if (disposed) return;
      socket = new WebSocket(socketUrl);
      socket.onopen = () => { retryDelay = 1000; };
      socket.onmessage = event => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'infrastructure.snapshot') {
            setOverview(message.overview);
            setScenario(message.overview.scenario || 'normal');
            setRunning(Boolean(message.overview.simulation_running));
            const stateEvents = (message.events || []).filter((item: { event_type: string }) => item.event_type === 'device.state_changed');
            const dependencyEvents = (message.events || []).filter((item: { event_type: string }) => item.event_type === 'device.dependency_state_changed');
            if (stateEvents.length || dependencyEvents.length) {
              setGraph(current => ({
                ...current,
                nodes: current.nodes.map(node => {
                  const change = stateEvents.find((item: { device_id: string; payload: Record<string, unknown> }) => item.device_id === node.id);
                  const dependency = dependencyEvents.find((item: { device_id: string; payload: Record<string, unknown> }) => item.device_id === node.id);
                  return {
                    ...node,
                    status: change ? String(change.payload.to || change.payload.status || node.status) : node.status,
                    dependency_state: dependency ? String(dependency.payload.state || node.dependency_state || 'healthy') : node.dependency_state,
                  };
                }),
              }));
            }
            const structuralEvents = (message.events || []).filter((item: { event_id: string; event_type: string }) => item.event_type === 'device.registered' || item.event_type === 'graph.edge_created');
            const newestGraphEvent = structuralEvents[0];
            if (newestGraphEvent && newestGraphEvent.event_id !== lastGraphEventRef.current) {
              lastGraphEventRef.current = newestGraphEvent.event_id;
              void refresh();
            }
          }
        } catch { /* Ignore malformed frames; the next snapshot will resynchronize. */ }
      };
      socket.onclose = () => {
        if (!disposed) {
          retryTimer = window.setTimeout(connect, retryDelay);
          retryDelay = Math.min(retryDelay * 2, 15000);
        }
      };
      socket.onerror = () => socket?.close();
    };
    connect();
    return () => {
      disposed = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [apiState]);
  async function toggleSimulation() {
    setBusy(true);
    try {
      const r = await fetch(API + '/api/v1/simulation/' + (running ? 'stop' : 'start'), { method: 'POST' });
      if (r.ok) { setRunning(!running); await refresh(); }
    } catch { /* status remains visible */ }
    finally { setBusy(false); }
  }
  async function seedDevices() {
    setBusy(true);
    try { await fetch(API + '/api/v1/devices/seed?count=120', { method: 'POST' }); await refresh(); }
    catch { setApiState('offline'); }
    finally { setBusy(false); }
  }
  async function changeScenario(next: string) {
    setBusy(true);
    try {
      const response = await fetch(API + '/api/v1/simulation/scenario', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario: next }),
      });
      if (response.ok) setScenario(next);
    } finally { setBusy(false); }
  }
  async function injectAnomaly(deviceId: string) {
    await fetch(API + '/api/v1/devices/' + deviceId + '/inject-anomaly', { method: 'POST' });
    await refresh();
  }
  async function toggleDeviceState(device: Device) {
    const status = device.status === 'online' ? 'maintenance' : 'online';
    await fetch(API + '/api/v1/devices/' + device.device_id + '/state', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await refresh();
  }
  const shownDevices = devices.filter(d => (d.name + d.device_id + d.device_type).toLowerCase().includes(filter.toLowerCase()));
  const navIcon = [Activity, Boxes, Cpu, Signal, Zap, Waves, Gauge, Activity, Radio, Waves, Boxes, Network, Activity, ShieldCheck, Gauge, Zap, Server, ShieldCheck, RotateCcw, Activity, Boxes, Boxes, Network, Gauge, Server];
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">N<span>∞</span></div><div><strong>NEXUS</strong><small>INFRASTRUCTURE OS</small></div></div>
      <div className="side-label">OPERATING ENVIRONMENTS</div>
      <nav>{workspaces.map((w, i) => { const Icon = navIcon[i]; return <button key={w} title={w} aria-current={active === w ? 'page' : undefined} className={active === w ? 'nav-item active' : 'nav-item'} onClick={() => setActive(w)}><Icon size={16}/><span>{w}</span>{active === w && <ChevronRight size={14}/>}</button>; })}</nav>
      <div className="sidebar-bottom"><div className="connection"><span className={apiState === 'online' ? 'status-dot live' : 'status-dot'} /> API {apiState.toUpperCase()}</div><small>BUILD 0.1.0 · FOUNDATION</small></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="breadcrumb">NEXUS / <b>{active.toUpperCase()}</b></div><div className="top-actions"><span className="live-tag"><i/> SIMULATION CORE</span><button className="icon-button" aria-label="Notifications"><Bell size={18}/></button><div className="avatar">NX</div></div></header>
      <section className="workspace">
        <div className="heading-row"><div><div className="eyebrow">UNIFIED INFRASTRUCTURE GRAPH <span>·</span> SYSTEM OVERVIEW</div><h1>{active === 'Command Nexus' ? 'Command Nexus' : active}</h1><p className="subtitle">A living model of connected assets, telemetry streams and intelligent operations.</p></div><div className="heading-actions"><button className="button subtle" onClick={refresh}><RotateCcw size={15}/> Refresh</button><button className="button primary" onClick={toggleSimulation} disabled={busy || apiState !== 'online'}>{running ? <Pause size={15}/> : <Play size={15}/>} {running ? 'Pause simulation' : 'Run simulation'}</button></div></div>
        {active === 'Command Nexus' ? <>
        <div className="metric-grid">
          <Metric icon={<Boxes/>} label="REGISTERED DEVICES" value={overview.device_count.toLocaleString()} foot="Virtual asset registry" />
          <Metric icon={<Radio/>} label="ONLINE DEVICES" value={overview.online.toLocaleString()} foot="Connected to simulation core" />
          <Metric icon={<Activity/>} label="EVENTS / SECOND" value={overview.events_per_second.toFixed(1)} foot="Observed telemetry throughput" />
          <Metric icon={<ShieldCheck/>} label="ANOMALIES" value={overview.anomaly_count.toString()} foot="Current detected events" />
        </div>
        <div className="dashboard-grid">
          <section className="panel universe-panel"><div className="panel-head"><div><span className="eyebrow">SPATIAL COMPUTING / 01</span><h2>Infrastructure Universe</h2></div><span className="panel-tag">INTERACTIVE 3D</span></div><div className="scene"><WorldScene graph={graph} onSelect={setSelectedDevice} selected={selectedDevice}/><div className="scene-overlay top-left"><span>ORBITAL VIEW</span><small>DRAG TO ROTATE · SCROLL TO ZOOM</small></div><div className="scene-overlay bottom-right"><span>{graph.nodes.length} GRAPH NODES · {graph.edges.length} GRAPH EDGES</span><small>RENDERING UP TO 320 NODES / AMBER = DEGRADED</small></div>{selectedDevice && <div className="scene-selection"><span>SELECTED NODE</span><b>{graph.nodes.find(n => n.id === selectedDevice)?.label || selectedDevice}</b><small>{graph.nodes.find(n => n.id === selectedDevice)?.kind.replaceAll("_", " ")} · {graph.nodes.find(n => n.id === selectedDevice)?.dependency_state || 'healthy'}</small><button onClick={() => setSelectedDevice(null)}>CLEAR SELECTION</button></div>}</div></section>
          <section className="panel telemetry-panel"><div className="panel-head"><div><span className="eyebrow">LIVE SYSTEM FEED</span><h2>Telemetry pulse</h2></div><span className="pulse-indicator">● LIVE</span></div><div className="pulse-visual"><div className="pulse-ring r1"/><div className="pulse-ring r2"/><div className="pulse-core"><Waves size={26}/></div></div><div className="pulse-stats"><div><small>SIMULATION</small><b>{overview.simulation_running ? 'RUNNING' : 'IDLE'}</b></div><div><small>OFFLINE</small><b>{overview.offline}</b></div><div><small>DEPENDENCY DEGRADED</small><b>{overview.degraded || 0}</b></div></div><button className="button outline full" onClick={seedDevices} disabled={busy || apiState !== 'online'}><Boxes size={15}/> Generate 120 virtual devices</button><div className="scenario-control"><span>SCENARIO INJECTION</span><div>{[['normal','NORMAL'],['anomaly_burst','ANOMALY BURST'],['partial_outage','PARTIAL OUTAGE']].map(([key,label]) => <button key={key} className={scenario === key ? 'scenario-button selected' : 'scenario-button'} onClick={() => changeScenario(key)} disabled={busy || apiState !== 'online'}>{label}</button>)}</div></div></section>
        </div>
        <section className="panel device-panel"><div className="panel-head"><div><span className="eyebrow">SHARED ASSET REGISTRY</span><h2>Device intelligence</h2></div><div className="searchbox"><Search size={15}/><input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Search device registry"/></div></div><div className="table-wrap"><table><thead><tr><th>DEVICE</th><th>CLASS</th><th>LOCATION</th><th>STATE</th><th>HEALTH</th><th>TELEMETRY</th><th>CONTROLS</th></tr></thead><tbody>{shownDevices.slice(0, 12).map(d => <tr key={d.device_id}><td><b>{d.name}</b><small>{d.device_id}</small></td><td>{d.device_type.replaceAll('_',' ')}</td><td>{d.location}</td><td><span className={d.status === 'online' ? 'state online' : 'state offline'}>{d.status}</span></td><td><div className="health"><span style={{width: d.health_score + '%'}}/><b>{d.health_score}%</b></div></td><td className="mono">{Object.entries(d.telemetry).slice(0,2).map(([k,v]) => k + ' ' + v.toFixed(1)).join(' · ') || '—'}</td><td><div className="row-controls"><button title="Inject anomaly" onClick={() => injectAnomaly(d.device_id)}><AlertTriangle size={13}/></button><button title="Toggle maintenance / online" onClick={() => toggleDeviceState(d)}><Power size={13}/></button></div></td></tr>)}</tbody></table>{shownDevices.length === 0 && <div className="empty">No devices found. Generate a starter fleet to populate the registry.</div>}</div></section>
        <footer className="footer"><span>NEXUS ∞ / THE LIVING DIGITAL INFRASTRUCTURE</span><span>SIMULATED DATA · NOT CONNECTED TO PHYSICAL EQUIPMENT</span></footer>
        </> : <Suspense fallback={<div className="module-loading">INITIALIZING SPATIAL WORKSPACE…</div>}><WorkspaceView active={active} devices={devices} graph={graph} api={API} refresh={refresh}/></Suspense> }
      </section>
    </main>
  </div>;
}

function Metric({ icon, label, value, foot }: { icon: React.ReactNode; label: string; value: string; foot: string }) {
  return <div className="metric panel"><div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-spark">◌</span></div><strong>{value}</strong><label>{label}</label><small>{foot}</small></div>;
}
export default App;
