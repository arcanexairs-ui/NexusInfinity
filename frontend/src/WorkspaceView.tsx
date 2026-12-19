import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Boxes, Cable, Database, Gauge, Plus, RefreshCw, ShieldAlert, Download, Play, Radio, Workflow, Wrench, Power, Waves, Search, Server } from 'lucide-react';
import { Canvas } from '@react-three/fiber';
import { Grid, Line, OrbitControls, Stars, Text } from '@react-three/drei';

type Device = { device_id: string; name: string; device_type: string; status: string; location: string; telemetry: Record<string, number>; health_score: number; dependency_state?: string; upstream_dependencies?: string[] };
type Graph = { nodes: { id: string; label: string; kind: string; status: string; dependency_state?: string; location: string }[]; edges: { source: string; target: string; kind: string }[] };
type Props = { active: string; devices: Device[]; graph: Graph; api: string; refresh: () => Promise<void> };
type EventRecord = { event_id: string; event_type: string; device_id: string | null; timestamp: number; payload: Record<string, unknown> };
type Sample = { device_id: string; metric: string; value: number; unit: string; timestamp: number; quality: string };
type Rule = { rule_id: string; name: string; metric: string; operator: string; threshold: number; action: string; enabled: boolean; trigger_count: number };
type MaintenanceItem = { device_id: string; name: string; device_type: string; location: string; status: string; dependency_state: string; upstream_dependencies: number; health_score: number; risk_score: number; risk_level: string; recent_anomalies: number; samples_analyzed: number; trend_per_sample: number };

const descriptions: Record<string, string> = {
  'Universe Explorer': 'Navigate the infrastructure graph as a spatial system map. The command-centre orbital scene is the current graph renderer.',
  'Industrial Twin': 'Inspect simulated industrial assets, operating states and sensor telemetry without connecting to physical control systems.',
  'Smart City': 'Model city-scale virtual infrastructure across districts, buildings, environmental sensors and mobility assets.',
  'Energy Grid': 'Explore simulated generation, distribution and demand telemetry across virtual grid assets.',
  'Agriculture': 'Monitor virtual soil, climate, irrigation and equipment telemetry for precision agriculture experiments.',
  'Smart Buildings': 'Explore building zones, environmental telemetry, occupancy signals and simulated building services.',
  'Environmental Lab': 'Study air quality, humidity, flow and temperature telemetry as a connected environmental observation network.',
  'Transportation': 'Model fleet telemetry, route-side sensors and transport infrastructure states.',
  'Water Systems': 'Explore simulated flow, pressure, quality and distribution network telemetry.',
  'Edge Computing': 'Inspect device groups and reason about gateway aggregation and edge-to-cloud data paths.',
  'Security Observatory': 'Review device availability, event activity and operational state changes in the virtual environment.',
  'Reliability Lab': 'Inspect availability, maintenance state, event frequency and simulated service interruptions.',
  'Data Science Lab': 'Explore generated telemetry samples as a foundation for feature engineering and anomaly experiments.',
  'Digital Twin Studio': 'Use the shared virtual-device model as the foundation for richer asset twins and scenario state.',
  'Infrastructure Simulator': 'Control scenario profiles that alter the virtual fleet and its telemetry characteristics.',
  'System Observatory': 'Inspect runtime status, graph size, retained telemetry and event activity.',
};

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error((await response.json()).detail || 'Request failed');
  return response.json();
}

function GraphMiniScene({ graph, selected, onSelect }: { graph: Graph; selected: string | null; onSelect: (id: string) => void }) {
  const nodes=graph.nodes.slice(0,120);
  const positions=useMemo(()=>{
    const map=new Map<string,[number,number,number]>();
    nodes.forEach((node,i)=>{
      const angle=i*2.39996, radius=1.2+Math.sqrt(i+1)*.25;
      map.set(node.id,[Math.cos(angle)*radius,Math.sin(i*1.17)*.9,Math.sin(angle)*radius]);
    });
    return map;
  },[nodes]);
  const edges=graph.edges.filter(edge=>positions.has(edge.source)&&positions.has(edge.target)).slice(0,260);
  return <Canvas camera={{position:[7,6,8],fov:48}} dpr={[1,1.4]}>
    <color attach="background" args={['#070b17']}/><fog attach="fog" args={['#070b17',12,30]}/>
    <ambientLight intensity={.75}/><pointLight position={[5,7,5]} intensity={28} color="#58dfff"/><pointLight position={[-6,-3,-5]} intensity={18} color="#9072ff"/>
    <Stars radius={50} depth={30} count={650} factor={2.2} fade speed={.25}/>
    {edges.map((edge,i)=><Line key={edge.source+edge.target+i} points={[positions.get(edge.source)!,positions.get(edge.target)!]} color="#387da8" transparent opacity={.4} lineWidth={.7}/>)}
    {nodes.map(node=>{
      const p=positions.get(node.id)!;
      const color=node.dependency_state==='degraded'?'#ffc66e':node.status==='online'?'#55dfff':node.status==='maintenance'?'#b18aff':'#ffad75';
      return <mesh key={node.id} position={p} onClick={event=>{event.stopPropagation();onSelect(node.id);}}>
        <sphereGeometry args={[selected===node.id ? 0.09 : 0.045,10,10]}/>
        <meshStandardMaterial color={selected===node.id?'#ffffff':color} emissive={color} emissiveIntensity={selected===node.id?2:.65}/>
      </mesh>;
    })}
    <OrbitControls enableDamping dampingFactor={.07} minDistance={4} maxDistance={18}/>
  </Canvas>;
}

function FactoryScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible = devices.slice(0, 16);
  const anchors = visible.map((_, i) => [(i % 4 - 1.5) * 2.35, 0.12, (Math.floor(i / 4) - 1.5) * 2.35] as [number, number, number]);
  return <Canvas camera={{ position: [11, 10, 13], fov: 42 }} dpr={[1, 1.6]}>
    <color attach="background" args={['#070b17']}/>
    <fog attach="fog" args={['#070b17', 18, 38]}/>
    <ambientLight intensity={0.75}/>
    <pointLight position={[4, 10, 5]} intensity={40} color="#59dfff"/>
    <pointLight position={[-8, 5, -7]} intensity={26} color="#896aff"/>
    <Stars radius={55} depth={30} count={900} factor={2.4} fade speed={0.25}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.08,0]}><planeGeometry args={[24,24]}/><meshStandardMaterial color="#0a1426" metalness={0.35} roughness={0.8}/></mesh>
    <Grid args={[24,24]} position={[0,-0.06,0]} cellColor="#1b5275" sectionColor="#347a9c" fadeDistance={28} infiniteGrid={false}/>
    {anchors.slice(0, visible.length - 1).map((p,i) => <Line key={i} points={[p, anchors[i+1]]} color="#2d83a8" lineWidth={1.2} transparent opacity={0.55}/>)}
    {visible.map((device,i) => {
      const p = anchors[i];
      const color = device.dependency_state === 'degraded' ? '#ffc66e' : device.status === 'online' ? '#3fd6c0' : device.status === 'maintenance' ? '#a98aff' : '#ffad75';
      const active = selected === device.device_id;
      return <group key={device.device_id} position={p}>
        <mesh position={[0,0.42,0]} onClick={event => {event.stopPropagation(); onSelect(device.device_id);}}>
          <boxGeometry args={[1.35,0.82,1.15]}/>
          <meshStandardMaterial color={active ? '#244e78' : '#142943'} emissive={color} emissiveIntensity={active ? 0.8 : 0.22} metalness={0.72} roughness={0.28}/>
        </mesh>
        <mesh position={[0,0.95,0]}><boxGeometry args={[0.95,0.18,0.82]}/><meshStandardMaterial color="#253e60" metalness={0.8} roughness={0.2}/></mesh>
        <mesh position={[0.42,1.13,0.28]}><sphereGeometry args={[0.09,14,14]}/><meshBasicMaterial color={color}/></mesh>
        <mesh position={[-0.4,0.85,-0.34]}><cylinderGeometry args={[0.13,0.13,0.48,16]}/><meshStandardMaterial color="#4e7297" metalness={0.8}/></mesh>
        <Text position={[0,1.42,0]} fontSize={0.13} color={active ? '#ffffff' : '#9bdfff'} anchorX="center" anchorY="middle" maxWidth={2}>{device.name.slice(0,20)}</Text>
      </group>;
    })}
    <mesh position={[0,0.18,-6.4]}><boxGeometry args={[11,0.3,0.55]}/><meshStandardMaterial color="#1b3552" metalness={0.7}/></mesh>
    <mesh position={[0,0.5,-6.4]}><boxGeometry args={[10.4,0.25,0.12]}/><meshStandardMaterial color="#53d8ef" emissive="#2183a8" emissiveIntensity={1.2}/></mesh>
    <OrbitControls enableDamping dampingFactor={0.06} minDistance={7} maxDistance={26} maxPolarAngle={Math.PI/2.05}/>
  </Canvas>;
}

function CityScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible = devices.slice(0, 20);
  const coords = visible.map((_, i) => [((i % 5) - 2) * 2.15, 0, (Math.floor(i / 5) - 1.5) * 2.15] as [number, number, number]);
  return <Canvas camera={{ position: [12, 13, 15], fov: 43 }} dpr={[1, 1.6]}>
    <color attach="background" args={['#07101c']}/><fog attach="fog" args={['#07101c',20,42]}/>
    <ambientLight intensity={0.8}/><pointLight position={[5,14,6]} intensity={48} color="#68dfff"/><pointLight position={[-9,7,-8]} intensity={30} color="#8a78ff"/>
    <Stars radius={65} depth={35} count={1100} factor={2.2} fade speed={0.2}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.12,0]}><planeGeometry args={[28,22]}/><meshStandardMaterial color="#0c1a29"/></mesh>
    <Grid args={[28,22]} position={[0,-0.1,0]} cellSize={1} cellThickness={0.5} sectionSize={5} sectionThickness={1} cellColor="#214765" sectionColor="#356b86" fadeDistance={32}/>
    <mesh position={[0,-0.04,0]}><boxGeometry args={[1.1,0.04,22]}/><meshStandardMaterial color="#17283b"/></mesh>
    <mesh position={[0,-0.03,0]}><boxGeometry args={[28,0.04,0.7]}/><meshStandardMaterial color="#17283b"/></mesh>
    {visible.map((device,i) => {
      const [x,_,z] = coords[i];
      const height = 0.85 + (i % 5) * 0.36;
      const color = device.dependency_state === 'degraded' ? '#ffc66e' : device.status === 'online' ? '#53d7e7' : device.status === 'maintenance' ? '#ad8cff' : '#ffad75';
      const active = selected === device.device_id;
      return <group key={device.device_id} position={[x,0,z]}>
        <mesh position={[0,height/2,0]} onClick={event => {event.stopPropagation();onSelect(device.device_id);}}>
          <boxGeometry args={[1.05,height,1.05]}/>
          <meshStandardMaterial color={active ? '#315f85' : '#142b45'} emissive={color} emissiveIntensity={active ? .65 : .16} metalness={.68} roughness={.3}/>
        </mesh>
        <mesh position={[0,height+0.1,0]}><boxGeometry args={[0.82,0.08,0.82]}/><meshStandardMaterial color="#6a8cac" metalness={.8}/></mesh>
        <mesh position={[0,height+0.22,0]}><sphereGeometry args={[0.07,12,12]}/><meshBasicMaterial color={color}/></mesh>
        <Text position={[0,height+0.43,0]} fontSize={0.12} color="#b4e9ff" anchorX="center" anchorY="middle" maxWidth={1.9}>{device.name.slice(0,18)}</Text>
      </group>;
    })}
    <OrbitControls enableDamping dampingFactor={.06} minDistance={8} maxDistance={28} maxPolarAngle={Math.PI/2.1}/>
  </Canvas>;
}

function EnergyGridScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible = devices.slice(0, 18);
  const positions = visible.map((_,i) => [((i % 6) - 2.5) * 2.0, 0, (Math.floor(i / 6) - 1) * 3.1] as [number,number,number]);
  return <Canvas camera={{ position: [12, 12, 15], fov: 43 }} dpr={[1,1.6]}>
    <color attach="background" args={['#070b18']}/><fog attach="fog" args={['#070b18',19,40]}/>
    <ambientLight intensity={.75}/><pointLight position={[3,12,6]} intensity={42} color="#63e5ff"/><pointLight position={[-10,5,-7]} intensity={24} color="#8b72ff"/>
    <Stars radius={60} depth={35} count={1000} factor={2.2} fade speed={.2}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.08,0]}><planeGeometry args={[25,18]}/><meshStandardMaterial color="#0b1426"/></mesh>
    <Grid args={[25,18]} position={[0,-.06,0]} cellSize={1} sectionSize={5} cellColor="#1c4565" sectionColor="#315d85" fadeDistance={30}/>
    {positions.slice(0,-1).map((p,i) => <Line key={i} points={[p,positions[i+1]]} color="#42d8f4" transparent opacity={.62} lineWidth={1.4}/>)}
    {visible.map((device,i) => {
      const p=positions[i], color=device.dependency_state==='degraded'?'#ffc66e':device.status==='online'?'#51e1c0':device.status==='maintenance'?'#ae8cff':'#ffad75', active=selected===device.device_id;
      return <group key={device.device_id} position={p}>
        <mesh position={[0,.22,0]} onClick={event=>{event.stopPropagation();onSelect(device.device_id);}}><boxGeometry args={[.95,.45,.95]}/><meshStandardMaterial color={active?'#345d88':'#172e4c'} emissive={color} emissiveIntensity={active ? 0.85 : 0.22} metalness={.8}/></mesh>
        <mesh position={[0,.85,0]}><cylinderGeometry args={[.07,.11,1.05,10]}/><meshStandardMaterial color="#6e8eaa" metalness={.8}/></mesh>
        <mesh position={[0,1.15,0]}><boxGeometry args={[1.25,.09,.12]}/><meshStandardMaterial color="#91b6cf" metalness={.9}/></mesh>
        <mesh position={[0,1.34,0]}><sphereGeometry args={[.09,12,12]}/><meshBasicMaterial color={color}/></mesh>
        <Text position={[0,1.65,0]} fontSize={.12} color="#b6edff" anchorX="center" anchorY="middle" maxWidth={1.8}>{device.name.slice(0,18)}</Text>
      </group>;
    })}
    <OrbitControls enableDamping dampingFactor={.06} minDistance={8} maxDistance={27} maxPolarAngle={Math.PI/2.05}/>
  </Canvas>;
}

function WaterScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible = devices.slice(0, 12);
  const points = visible.map((_,i) => [((i % 4) - 1.5) * 3.0, 0, (Math.floor(i / 4) - 1) * 3.0] as [number,number,number]);
  return <Canvas camera={{position:[11,11,14],fov:43}} dpr={[1,1.6]}>
    <color attach="background" args={['#06101b']}/><fog attach="fog" args={['#06101b',18,40]}/>
    <ambientLight intensity={.78}/><pointLight position={[5,12,6]} intensity={42} color="#58dfff"/><pointLight position={[-8,5,-7]} intensity={25} color="#5c92ff"/>
    <Stars radius={60} depth={35} count={900} factor={2.1} fade speed={.2}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.1,0]}><planeGeometry args={[22,18]}/><meshStandardMaterial color="#0a1c2c"/></mesh>
    <Grid args={[22,18]} position={[0,-.08,0]} cellSize={1} sectionSize={4} cellColor="#1c526c" sectionColor="#347a93" fadeDistance={30}/>
    {points.slice(0,-1).map((p,i)=><Line key={i} points={[p,points[i+1]]} color="#42bce8" lineWidth={2} transparent opacity={.65}/>)}
    {visible.map((device,i)=>{
      const p=points[i],color=device.dependency_state==='degraded'?'#ffc66e':device.status==='online'?'#54d9ee':device.status==='maintenance'?'#b18aff':'#ffad75',active=selected===device.device_id;
      return <group key={device.device_id} position={p}>
        <mesh position={[0,.72,0]} onClick={event=>{event.stopPropagation();onSelect(device.device_id);}}><cylinderGeometry args={[.58,.58,1.45,24]}/><meshStandardMaterial color={active?'#2b6386':'#173b58'} emissive={color} emissiveIntensity={active ? 0.55 : 0.15} metalness={.7} roughness={.3}/></mesh>
        <mesh position={[0,.4,0]}><cylinderGeometry args={[.51,.51,.68,24]}/><meshStandardMaterial color="#1686c1" emissive="#0874b4" emissiveIntensity={.55} transparent opacity={.72}/></mesh>
        <mesh position={[.67,.22,0]}><boxGeometry args={[.24,.22,.24]}/><meshStandardMaterial color="#93b4c7" metalness={.8}/></mesh>
        <mesh position={[0,1.55,0]}><sphereGeometry args={[.08,12,12]}/><meshBasicMaterial color={color}/></mesh>
        <Text position={[0,1.83,0]} fontSize={.12} color="#b3ecff" anchorX="center" anchorY="middle" maxWidth={2}>{device.name.slice(0,18)}</Text>
      </group>;
    })}
    <OrbitControls enableDamping dampingFactor={.06} minDistance={7} maxDistance={26} maxPolarAngle={Math.PI/2.05}/>
  </Canvas>;
}

function TransportScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible=devices.slice(0,16);
  const points=visible.map((_,i)=>[((i%4)-1.5)*2.4,0, (Math.floor(i/4)-1.5)*2.4] as [number,number,number]);
  return <Canvas camera={{position:[11,12,14],fov:43}} dpr={[1,1.6]}>
    <color attach="background" args={['#070b18']}/><fog attach="fog" args={['#070b18',18,38]}/>
    <ambientLight intensity={.78}/><pointLight position={[5,13,6]} intensity={42} color="#63dfff"/><pointLight position={[-8,5,-7]} intensity={24} color="#9a7aff"/>
    <Stars radius={58} depth={32} count={850} factor={2.1} fade speed={.2}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.1,0]}><planeGeometry args={[23,23]}/><meshStandardMaterial color="#101b2b"/></mesh>
    <Grid args={[23,23]} position={[0,-.08,0]} cellSize={1} sectionSize={5} cellColor="#1d4261" sectionColor="#355e7e" fadeDistance={30}/>
    {[-3.6,0,3.6].map((z,i)=><mesh key={i} position={[0,-.03,z]}><boxGeometry args={[22,.06,.72]}/><meshStandardMaterial color="#1a2c40"/></mesh>)}
    {[-3.6,0,3.6].map((z,i)=><Line key={'lane'+i} points={[[-10,.02,z],[10,.02,z]]} color="#8eb9d1" transparent opacity={.35} lineWidth={1}/>)}
    {visible.map((device,i)=>{
      const [x,_,z]=points[i],color=device.dependency_state==='degraded'?'#ffc66e':device.status==='online'?'#5ce0bf':device.status==='maintenance'?'#ad8aff':'#ffad75',active=selected===device.device_id;
      return <group key={device.device_id} position={[x,.12,z]}>
        <mesh onClick={event=>{event.stopPropagation();onSelect(device.device_id);}}><boxGeometry args={[1.15,.48,.7]}/><meshStandardMaterial color={active?'#38658d':'#1b3553'} emissive={color} emissiveIntensity={active ? 0.85 : 0.18} metalness={.65}/></mesh>
        <mesh position={[0,.28,0]}><boxGeometry args={[.65,.22,.58]}/><meshStandardMaterial color="#7895ae" metalness={.7}/></mesh>
        <mesh position={[.48,.4,.24]}><sphereGeometry args={[.055,10,10]}/><meshBasicMaterial color={color}/></mesh>
        <Text position={[0,.75,0]} fontSize={.12} color="#b7eaff" anchorX="center" anchorY="middle" maxWidth={2}>{device.name.slice(0,18)}</Text>
      </group>;
    })}
    <OrbitControls enableDamping dampingFactor={.06} minDistance={7} maxDistance={27} maxPolarAngle={Math.PI/2.05}/>
  </Canvas>;
}

function BuildingScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible=devices.slice(0,15);
  return <Canvas camera={{position:[10,10,13],fov:43}} dpr={[1,1.6]}>
    <color attach="background" args={['#070b18']}/><fog attach="fog" args={['#070b18',16,36]}/>
    <ambientLight intensity={.78}/><pointLight position={[5,12,5]} intensity={40} color="#63dfff"/><pointLight position={[-7,4,-6]} intensity={26} color="#9b7aff"/>
    <Stars radius={55} depth={30} count={850} factor={2.1} fade speed={.2}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.12,0]}><planeGeometry args={[18,18]}/><meshStandardMaterial color="#0a1427"/></mesh>
    <Grid args={[18,18]} position={[0,-.1,0]} cellSize={1} sectionSize={3} cellColor="#21496c" sectionColor="#39739a" fadeDistance={25}/>
    {[0,1,2].map(floor=><group key={floor} position={[0,floor*1.75,0]}>
      <mesh position={[0,.06,0]}><boxGeometry args={[6,.12,5]}/><meshStandardMaterial color="#1b3553" metalness={.65} roughness={.3}/></mesh>
      {[-1.8,0,1.8].map((x,i)=><mesh key={i} position={[x,.65,0]}><boxGeometry args={[1.55,1.05,4.3]}/><meshStandardMaterial color="#19314d" transparent opacity={.68} metalness={.55} roughness={.22}/></mesh>)}
      <mesh position={[0,.75,-2.3]}><boxGeometry args={[5.8,1.2,.1]}/><meshStandardMaterial color="#294968" transparent opacity={.7}/></mesh>
    </group>)}
    <mesh position={[0,2.7,0]}><boxGeometry args={[.65,5.4,.65]}/><meshStandardMaterial color="#3b5478" metalness={.7}/></mesh>
    {visible.map((device,i)=>{
      const floor=i%3, slot=Math.floor(i/3), x=(slot%3-1)*1.8, z=(Math.floor(slot/3)-1)*1.5, y=floor*1.75+.28;
      const color=device.dependency_state==='degraded'?'#ffc66e':device.status==='online'?'#5be0bd':device.status==='maintenance'?'#b08aff':'#ffad75',active=selected===device.device_id;
      return <group key={device.device_id} position={[x,y,z]}>
        <mesh onClick={event=>{event.stopPropagation();onSelect(device.device_id);}}><boxGeometry args={[.42,.34,.42]}/><meshStandardMaterial color={active?'#ffffff':'#24486a'} emissive={color} emissiveIntensity={active?1.8:.85}/></mesh>
        <mesh position={[0,.28,0]}><sphereGeometry args={[.065,10,10]}/><meshBasicMaterial color={color}/></mesh>
      </group>;
    })}
    <Text position={[0,5.6,0]} fontSize={.18} color="#b8eaff" anchorX="center" anchorY="middle">NEXUS / BUILDING A</Text>
    <OrbitControls enableDamping dampingFactor={.06} minDistance={7} maxDistance={24} maxPolarAngle={Math.PI/2.02}/>
  </Canvas>;
}

function FarmScene({ devices, selected, onSelect }: { devices: Device[]; selected: string | null; onSelect: (id: string) => void }) {
  const visible=devices.slice(0,16);
  const positions=visible.map((_,i)=>[((i%4)-1.5)*2.5,0,(Math.floor(i/4)-1.5)*2.5] as [number,number,number]);
  return <Canvas camera={{position:[10,12,13],fov:43}} dpr={[1,1.6]}>
    <color attach="background" args={['#07111a']}/><fog attach="fog" args={['#07111a',18,38]}/>
    <ambientLight intensity={.85}/><pointLight position={[5,12,6]} intensity={38} color="#8ce8c1"/><pointLight position={[-8,5,-7]} intensity={22} color="#66bfff"/>
    <Stars radius={55} depth={30} count={800} factor={2} fade speed={.2}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.12,0]}><planeGeometry args={[22,22]}/><meshStandardMaterial color="#13251f"/></mesh>
    <Grid args={[22,22]} position={[0,-.1,0]} cellSize={1} sectionSize={4} cellColor="#284a3b" sectionColor="#47785a" fadeDistance={28}/>
    {[-1.5,-.5,.5,1.5].map((row,i)=><Line key={i} points={[[-5,-.03,row*2.5],[5,-.03,row*2.5]]} color="#438e63" lineWidth={2} transparent opacity={.6}/>)}
    {visible.map((device,i)=>{
      const p=positions[i],color=device.dependency_state==='degraded'?'#ffc66e':device.status==='online'?'#6de5a4':device.status==='maintenance'?'#b28aff':'#ffad75',active=selected===device.device_id;
      return <group key={device.device_id} position={p}>
        <mesh position={[0,.12,0]} onClick={event=>{event.stopPropagation();onSelect(device.device_id);}}><boxGeometry args={[1.65,.18,1.55]}/><meshStandardMaterial color={active?'#345e4a':'#203d31'} emissive={color} emissiveIntensity={active ? 0.45 : 0.12}/></mesh>
        {[[-.45,.55,-.35],[.35,.48,.28],[.0,.62,.0]].map((q,j)=><group key={j} position={q as [number,number,number]}><mesh><cylinderGeometry args={[.035,.055,.65,7]}/><meshStandardMaterial color="#4d9565"/></mesh><mesh position={[0,.28,0]}><sphereGeometry args={[.19,10,10]}/><meshStandardMaterial color={j===1?'#66b875':'#3f9b64'} roughness={.9}/></mesh></group>)}
        <mesh position={[.62,.35,-.55]}><cylinderGeometry args={[.045,.045,.7,8]}/><meshStandardMaterial color="#a4c2d0"/></mesh>
        <mesh position={[.62,.72,-.55]}><sphereGeometry args={[.075,10,10]}/><meshBasicMaterial color={color}/></mesh>
        <Text position={[0,1.0,0]} fontSize={.12} color="#c0f0d5" anchorX="center" anchorY="middle" maxWidth={2}>{device.name.slice(0,18)}</Text>
      </group>;
    })}
    <OrbitControls enableDamping dampingFactor={.06} minDistance={7} maxDistance={26} maxPolarAngle={Math.PI/2.05}/>
  </Canvas>;
}

export default function WorkspaceView({ active, devices, graph, api, refresh }: Props) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [registryItems, setRegistryItems] = useState<Device[]>(devices);
  const [registryFilter, setRegistryFilter] = useState('');
  const [registryPage, setRegistryPage] = useState(0);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceItem[]>([]);
  const [edgeDevices, setEdgeDevices] = useState<Device[]>([]);
  const [aggregationMode, setAggregationMode] = useState('average');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [deviceName, setDeviceName] = useState('New virtual sensor');
  const [deviceType, setDeviceType] = useState('temperature_sensor');
  const [location, setLocation] = useState('LAB-01');
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [ruleName, setRuleName] = useState('High temperature watch');
  const [metric, setMetric] = useState('temperature');
  const [operator, setOperator] = useState('gt');
  const [threshold, setThreshold] = useState('45');
  const [action, setAction] = useState('raise_alert');
  const [datasetCount, setDatasetCount] = useState('500');
  const [benchmarkCount, setBenchmarkCount] = useState('100000');
  const [benchmark, setBenchmark] = useState<{ count: number; duration: number; rate: number } | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);
  const [scenario, setScenario] = useState('normal');
  const [runtime, setRuntime] = useState<Record<string, unknown>>({});
  const [systemStatus, setSystemStatus] = useState<Record<string, Record<string, unknown>>>({});
  const [mqttStatus, setMqttStatus] = useState<Record<string, unknown>>({});

  useEffect(() => {
    setNotice('');
    if (active === 'Device Registry') {
      fetch(api + '/api/v1/devices?limit=1000').then(r => r.json()).then(v => setRegistryItems(v.items || [])).catch(() => setRegistryItems(devices));
    }
    if (active === 'Anomaly Lab' || active === 'Security Observatory' || active === 'System Observatory' || active === 'Reliability Lab') {
      fetch(api + '/api/v1/events?limit=150').then(r => r.json()).then(v => setEvents(v.items || [])).catch(() => setEvents([]));
    }
    if (active === 'Telemetry Engine' || active === 'Data Science Lab' || active === 'Environmental Lab') {
      fetch(api + '/api/v1/telemetry/history?limit=1000').then(r => r.json()).then(v => setSamples(v.items || [])).catch(() => setSamples([]));
    }
    if (active === 'Edge Computing') {
      fetch(api + '/api/v1/devices?limit=1000').then(r => r.json()).then(v => setEdgeDevices(v.items || [])).catch(() => setEdgeDevices([]));
    }
    if (active === 'Predictive Maintenance') {
      fetch(api + '/api/v1/maintenance/insights?limit=100').then(r => r.json()).then(v => setMaintenance(v.items || [])).catch(() => setMaintenance([]));
    }
    if (active === 'Automation Studio') {
      fetch(api + '/api/v1/automation/rules').then(r => r.json()).then(v => setRules(v.items || [])).catch(() => setRules([]));
    }
    if (active === 'Infrastructure Simulator') {
      const loadRuntime = () => fetch(api + '/api/v1/overview').then(r => r.json()).then(v => { setRuntime(v); setScenario(v.scenario || 'normal'); }).catch(() => setRuntime({}));
      loadRuntime();
      const timer = setInterval(loadRuntime, 2500);
      return () => clearInterval(timer);
    }
    if (active === 'Security Observatory') {
      fetch(api + '/api/v1/messaging/mqtt').then(r => r.json()).then(v => setMqttStatus(v)).catch(() => setMqttStatus({ unavailable: true }));
    }
    if (active === 'System Observatory') {
      const loadStatus = async () => {
        const endpoints = ['metrics','messaging/mqtt','storage/influxdb','storage/sqlite'];
        const values = await Promise.all(endpoints.map(path => fetch(api + '/api/v1/' + path).then(r => r.json()).catch(() => ({ unavailable: true }))));
        setSystemStatus(Object.fromEntries(endpoints.map((path, index) => [path, values[index]])));
      };
      loadStatus();
      const timer = setInterval(loadStatus, 5000);
      return () => clearInterval(timer);
    }
  }, [active, api, devices.length, graph.edges.length]);

  const filteredRegistry = useMemo(() => registryItems.filter(d => (d.name + d.device_id + d.device_type + d.location).toLowerCase().includes(registryFilter.toLowerCase())), [registryItems, registryFilter]);
  const visibleRegistry = filteredRegistry.slice(registryPage * 100, (registryPage + 1) * 100);
  const registryPages = Math.max(1, Math.ceil(filteredRegistry.length / 100));
  const gatewaySummary = useMemo(() => {
    const groups = new Map<string, Device[]>();
    edgeDevices.forEach(device => {
      const rows = groups.get(device.location) || [];
      rows.push(device);
      groups.set(device.location, rows);
    });
    return [...groups.entries()].map(([location, rows]) => {
      const metrics = new Map<string, number[]>();
      rows.forEach(device => Object.entries(device.telemetry).forEach(([metric, value]) => {
        const values = metrics.get(metric) || [];
        values.push(value);
        metrics.set(metric, values);
      }));
      const aggregate = Object.fromEntries([...metrics.entries()].map(([metric, values]) => {
        const value = aggregationMode === 'min' ? Math.min(...values) : aggregationMode === 'max' ? Math.max(...values) : values.reduce((sum, item) => sum + item, 0) / values.length;
        return [metric, value];
      }));
      return { location, devices: rows.length, online: rows.filter(d => d.status === 'online').length, offline: rows.filter(d => d.status !== 'online').length, degraded: rows.filter(d => d.dependency_state === 'degraded').length, aggregate: aggregate as Record<string, number> };
    }).sort((a,b) => b.devices-a.devices);
  }, [edgeDevices, aggregationMode]);

  const environmentalSummary = useMemo(() => {
    const groups = new Map<string, Sample[]>();
    samples.forEach(sample => {
      const rows = groups.get(sample.metric) || [];
      rows.push(sample);
      groups.set(sample.metric, rows);
    });
    return [...groups.entries()].map(([metric, rows]) => {
      const values = rows.map(row => row.value);
      const mean = values.reduce((sum,value)=>sum+value,0)/Math.max(1,values.length);
      const variance = values.reduce((sum,value)=>sum+(value-mean)**2,0)/Math.max(1,values.length);
      return { metric, unit: rows.at(-1)?.unit || '', count: rows.length, mean, min: Math.min(...values), max: Math.max(...values), standardDeviation: Math.sqrt(variance), latest: values.at(-1) || 0 };
    });
  }, [samples]);

  const deviceFeatures = useMemo(() => {
    const groups = new Map<string, Sample[]>();
    samples.forEach(sample => {
      const rows = groups.get(sample.device_id) || [];
      rows.push(sample);
      groups.set(sample.device_id, rows);
    });
    return [...groups.entries()].map(([device_id, rows]) => {
      const values = rows.map(row => row.value);
      const mean = values.reduce((sum,value)=>sum+value,0)/Math.max(1,values.length);
      const variance = values.reduce((sum,value)=>sum+(value-mean)**2,0)/Math.max(1,values.length);
      const first = values[0] || 0, last = values.at(-1) || 0;
      return { device_id, metric: rows.at(-1)?.metric || 'unknown', samples: values.length, mean, standardDeviation: Math.sqrt(variance), min: Math.min(...values), max: Math.max(...values), delta: last-first };
    }).sort((a,b)=>b.standardDeviation-a.standardDeviation);
  }, [samples]);

  const latestSamples = useMemo(() => samples.slice(-80), [samples]);
  const chartPoints = useMemo(() => {
    if (!latestSamples.length) return '';
    const values = latestSamples.map(s => s.value);
    const min = Math.min(...values), max = Math.max(...values), range = max - min || 1;
    return values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${94 - ((v - min) / range) * 82}`).join(' ');
  }, [latestSamples]);

  async function runAction(actionFn: () => Promise<void>) {
    setBusy(true); setNotice('');
    try { await actionFn(); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Operation failed'); }
    finally { setBusy(false); }
  }

  async function addDevice() {
    await runAction(async () => {
      await postJson(api + '/api/v1/devices', { name: deviceName, device_type: deviceType, location });
      setNotice('Virtual device registered in the shared infrastructure graph.');
      await refresh();
    });
  }

  async function connectNodes() {
    await runAction(async () => {
      const response = await fetch(api + `/api/v1/devices/${source}/connect/${target}`, { method: 'POST' });
      if (!response.ok) throw new Error((await response.json()).detail || 'Connection failed');
      setNotice('Graph edge created. The shared graph has been refreshed.');
      await refresh();
    });
  }

  async function createRule() {
    await runAction(async () => {
      const rule = await postJson(api + '/api/v1/automation/rules', { name: ruleName, metric, operator, threshold: Number(threshold), action });
      setRules(current => [rule, ...current]);
      setNotice('Automation rule saved and active in the simulation engine.');
    });
  }
  async function updateScenario(next: string) {
    await runAction(async () => {
      await postJson(api + '/api/v1/simulation/scenario', { scenario: next });
      setScenario(next);
      const response = await fetch(api + '/api/v1/overview');
      setRuntime(await response.json());
      setNotice('Simulation scenario profile updated.');
    });
  }
  async function toggleRuntime() {
    await runAction(async () => {
      const running = Boolean(runtime.simulation_running);
      await fetch(api + '/api/v1/simulation/' + (running ? 'stop' : 'start'), { method: 'POST' });
      const response = await fetch(api + '/api/v1/overview');
      setRuntime(await response.json());
    });
  }
  async function seedFleet() {
    await runAction(async () => {
      const response = await fetch(api + '/api/v1/devices/seed?count=500', { method: 'POST' });
      if (!response.ok) throw new Error((await response.json()).detail || 'Fleet generation failed');
      setNotice('500 virtual devices added to the shared infrastructure graph.');
      await refresh();
    });
  }
  async function toggleSelectedAssetState() {
    const selected = devices.find(device => device.device_id === selectedAsset);
    if (!selected) return;
    await runAction(async () => {
      const next = selected.status === 'online' ? 'maintenance' : 'online';
      const response = await fetch(api + `/api/v1/devices/${selected.device_id}/state`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) throw new Error('Device state update failed');
      await refresh();
      setNotice(`${selected.name} state changed to ${next}.`);
    });
  }

  function downloadDataset() {
    const count = Math.max(1, Math.min(50000, Number(datasetCount) || 500));
    const rows = ['sample_id,metric,value,unit,timestamp,quality'];
    const configs: Record<string, [number, number, string]> = { temperature: [22, 8, 'C'], humidity: [48, 18, '%'], pressure: [101.3, 7, 'kPa'], vibration: [2.4, 1.1, 'mm/s'], power: [12, 5, 'kW'], flow: [35, 12, 'L/min'], air_quality: [42, 15, 'AQI'], soil_moisture: [48, 18, '%'], occupancy: [55, 25, '%'], traffic_flow: [800, 400, 'veh/h'] };
    const [base, amplitude, unit] = configs[metric] || configs.temperature;
    for (let i = 0; i < count; i++) {
      const value = base + Math.sin(i / 13) * amplitude * .35 + (Math.random() - .5) * amplitude * .08;
      rows.push(`${i + 1},${metric},${value.toFixed(4)},${unit},${new Date(Date.now() + i * 1000).toISOString()},synthetic`);
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = `nexus-${metric}-dataset-${count}.csv`; link.click();
    URL.revokeObjectURL(link.href);
    setNotice(`Generated and downloaded ${count.toLocaleString()} synthetic samples. These are client-generated test data, not measured physical readings.`);
  }

  function runBenchmark() {
    const count = Math.max(1000, Math.min(1000000, Number(benchmarkCount) || 100000));
    const start = performance.now();
    let checksum = 0;
    for (let i = 0; i < count; i++) checksum += Math.sin(i * .013) * Math.cos(i * .007);
    const duration = performance.now() - start;
    setBenchmark({ count, duration, rate: Math.round(count / (duration / 1000)) });
    setNotice(`Client-side numeric loop completed. Checksum ${checksum.toFixed(3)}. This is not a backend or MQTT benchmark.`);
  }

  const hasDedicatedScene = ['Industrial Twin','Smart City','Energy Grid','Water Systems','Agriculture','Smart Buildings','Transportation','Universe Explorer'].includes(active);
  const heading = <><div className="module-intro"><div className="eyebrow">NEXUS WORKSPACE / LIVE SHARED DATA</div><h2>{active}</h2><p>{descriptions[active] || 'A specialized environment connected to the NEXUS shared infrastructure model.'}</p></div>{!hasDedicatedScene && <section className="panel mini-graph-panel"><div className="panel-head"><div><span className="eyebrow">SPATIAL GRAPH / SHARED ASSET MODEL</span><h2>Live infrastructure topology</h2></div><span className="panel-tag">INTERACTIVE 3D</span></div><div className="mini-graph-scene"><GraphMiniScene graph={graph} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>{graph.nodes.length} GRAPH NODES / {graph.edges.length} EDGES</span><small>RENDERING UP TO 120 NODES · AMBER = DEGRADED</small></div>{selectedAsset && <div className="scene-selection"><span>SELECTED NODE</span><b>{graph.nodes.find(n=>n.id===selectedAsset)?.label || selectedAsset}</b><button onClick={()=>setSelectedAsset(null)}>CLEAR</button></div>}</div></section>}</>;
  const feedback = notice && <div className="module-notice">{notice}</div>;

  if (active === 'Digital Twin Studio') {
    const twin=devices.find(device=>device.device_id===selectedAsset)||devices[0]||null;
    return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Digital twin asset selector</h2><Boxes size={18}/></div><div className="module-form"><label>SELECT VIRTUAL ASSET<select value={twin?.device_id||''} onChange={e=>setSelectedAsset(e.target.value)}>{devices.map(device=><option key={device.device_id} value={device.device_id}>{device.name} · {device.device_id}</option>)}</select></label><p className="module-copy">The twin inspector reads from the same shared device registry used by the command centre and domain scenes.</p></div></section><section className="panel module-panel"><div className="panel-head"><h2>Live twin state</h2><Activity size={18}/></div>{twin?<><div className="big-number">{twin.name}<small>{twin.device_id}</small></div><div className="module-stats"><span>Class <b>{twin.device_type}</b></span><span>State <b>{twin.status}</b></span><span>Health <b>{twin.health_score}%</b></span><span>Location <b>{twin.location}</b></span><span>Dependencies <b>{twin.upstream_dependencies?.length || 0}</b></span><span>Dependency health <b>{twin.dependency_state || "healthy"}</b></span></div><div className="module-form"><button className="button outline" onClick={toggleSelectedAssetState} disabled={busy}><Power size={14}/> Toggle virtual operating state</button></div></>:<p className="module-copy">No virtual devices are registered yet. Add a device in Device Registry.</p>}</section></div><section className="panel module-panel"><div className="panel-head"><h2>Twin telemetry properties</h2></div>{twin?<div className="module-stats">{Object.entries(twin.telemetry).map(([metric,value])=><span key={metric}>{metric} <b>{value.toFixed(3)}</b></span>)}</div>:null}<p className="module-copy">This release implements a live data-backed asset twin. Geometry-specific behavior, physics constraints, versioned twin schemas and calibration workflows remain future extensions.</p></section>{feedback}</>;
  }

  if (active === 'Data Science Lab') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Telemetry feature matrix</h2><Database size={18}/></div><div className="big-number">{deviceFeatures.length}<small>DEVICES WITH RETAINED SAMPLES</small></div><div className="module-stats"><span>Rows analyzed <b>{samples.length}</b></span><span>Features <b>mean · std · min · max · delta</b></span><span>Window <b>rolling sample set</b></span></div></section><section className="panel module-panel"><div className="panel-head"><h2>Feature engineering notes</h2><Activity size={18}/></div><p className="module-copy">Each device is summarized into descriptive statistical features from the retained telemetry window. The ranking by standard deviation is exploratory; it is not a trained classifier and should not be interpreted as an anomaly verdict.</p></section></div><section className="panel module-panel"><div className="panel-head"><h2>Highest-variance device features</h2><button className="button subtle" onClick={()=>runAction(async()=>{const r=await fetch(api+'/api/v1/telemetry/history?limit=5000');setSamples((await r.json()).items||[]);})}><RefreshCw size={14}/> Refresh feature set</button></div><div className="table-wrap"><table><thead><tr><th>DEVICE</th><th>METRIC</th><th>SAMPLES</th><th>MEAN</th><th>STD DEV</th><th>MIN / MAX</th><th>WINDOW DELTA</th></tr></thead><tbody>{deviceFeatures.slice(0,40).map(row=><tr key={row.device_id}><td>{row.device_id}</td><td>{row.metric}</td><td>{row.samples}</td><td>{row.mean.toFixed(3)}</td><td>{row.standardDeviation.toFixed(3)}</td><td>{row.min.toFixed(2)} / {row.max.toFixed(2)}</td><td className="mono">{row.delta.toFixed(3)}</td></tr>)}</tbody></table></div></section>{feedback}</>;

  if (active === 'Environmental Lab') return <>{heading}<div className="module-grid">{environmentalSummary.map(item=><section className="panel module-panel" key={item.metric}><div className="panel-head"><h2>{item.metric.replaceAll('_',' ').toUpperCase()}</h2><Activity size={18}/></div><div className="big-number">{item.latest.toFixed(2)}<small>LATEST READING · {item.unit}</small></div><div className="module-stats"><span>Mean <b>{item.mean.toFixed(2)}</b></span><span>Range <b>{item.min.toFixed(2)}–{item.max.toFixed(2)}</b></span><span>σ <b>{item.standardDeviation.toFixed(3)}</b></span></div></section>)}</div><section className="panel module-panel"><div className="panel-head"><h2>Environmental observation set</h2><button className="button subtle" onClick={()=>runAction(async()=>{const r=await fetch(api+'/api/v1/telemetry/history?limit=5000');setSamples((await r.json()).items||[]);})}><RefreshCw size={14}/> Refresh samples</button></div><div className="module-stats"><span>Samples <b>{samples.length}</b></span><span>Metrics <b>{environmentalSummary.length}</b></span><span>Data source <b>SIMULATOR</b></span></div><p className="module-copy">Statistics are calculated from the retained synthetic telemetry window. They are descriptive summaries, not calibrated environmental measurements or regulatory air-quality assessments.</p></section>{feedback}</>;

  if (active === 'Edge Computing') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Virtual edge gateway fabric</h2><Server size={18}/></div><div className="big-number">{gatewaySummary.length}<small>SIMULATED EDGE GATEWAYS BY LOCATION</small></div><div className="module-stats"><span>Devices aggregated <b>{edgeDevices.length}</b></span><span>Online <b>{edgeDevices.filter(d=>d.status==='online').length}</b></span><span>Offline / maintenance <b>{edgeDevices.filter(d=>d.status!=='online').length}</b></span></div></section><section className="panel module-panel"><div className="panel-head"><h2>Edge aggregation policy</h2><Workflow size={18}/></div><div className="module-form"><label>AGGREGATION FUNCTION<select value={aggregationMode} onChange={e=>setAggregationMode(e.target.value)}><option value="average">Arithmetic mean</option><option value="min">Minimum</option><option value="max">Maximum</option></select></label><p className="module-copy">The client groups the first 1,000 loaded virtual devices by site and computes a location-level metric summary. This is an interactive edge-processing demonstration, not a deployed gateway.</p></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Gateway aggregation table</h2><button className="button subtle" onClick={()=>runAction(async()=>{const r=await fetch(api+'/api/v1/devices?limit=1000');setEdgeDevices((await r.json()).items||[]);})}><RefreshCw size={14}/> Refresh edge snapshot</button></div><div className="table-wrap"><table><thead><tr><th>VIRTUAL GATEWAY</th><th>DEVICES</th><th>ONLINE</th><th>OFFLINE / MAINT.</th><th>DEPENDENCY DEGRADED</th><th>AGGREGATED TELEMETRY</th></tr></thead><tbody>{gatewaySummary.map(row=><tr key={row.location}><td><b>{row.location} EDGE NODE</b><small>LOCAL AGGREGATION ZONE</small></td><td>{row.devices}</td><td>{row.online}</td><td>{row.offline}</td><td>{row.degraded}</td><td className="mono">{Object.entries(row.aggregate).map(([metric,value])=>metric+' '+value.toFixed(2)).join(' · ')}</td></tr>)}</tbody></table></div></section>{feedback}</>;

  if (active === 'Infrastructure Simulator') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Scenario control plane</h2><Workflow size={18}/></div><div className="scenario-control simulator-scenarios"><span>ACTIVE SIMULATION PROFILE</span><div>{[['normal','NORMAL'],['anomaly_burst','ANOMALY BURST'],['partial_outage','PARTIAL OUTAGE']].map(([key,label]) => <button key={key} className={scenario===key?'scenario-button selected':'scenario-button'} onClick={()=>updateScenario(key)} disabled={busy}>{label}</button>)}</div></div><div className="module-form"><button className="button primary" onClick={toggleRuntime} disabled={busy}><Play size={15}/>{runtime.simulation_running?'Stop simulation':'Start simulation'}</button><button className="button outline" onClick={seedFleet} disabled={busy}><Plus size={15}/> Add 500 virtual devices</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Runtime envelope</h2><Gauge size={18}/></div><div className="big-number">{Number(runtime.device_count||0).toLocaleString()}<small>REGISTERED VIRTUAL DEVICES</small></div><div className="module-stats"><span>Online <b>{String(runtime.online||0)}</b></span><span>Offline <b>{String(runtime.offline||0)}</b></span><span>Events/s <b>{String(runtime.events_per_second||0)}</b></span></div><p className="module-copy">Scenario changes affect only the virtual simulator. No physical equipment is addressed.</p></section></div>{feedback}</>;

  if (active === 'System Observatory') return <>{heading}<div className="module-grid">{Object.entries(systemStatus).map(([key,value])=><section className="panel module-panel" key={key}><div className="panel-head"><h2>{key.replaceAll('/',' · ').toUpperCase()}</h2><Activity size={18}/></div><div className="module-stats"><span>Status <b>{String(value.status || (value.enabled===false?'DISABLED':value.unavailable?'UNAVAILABLE':'READY'))}</b></span><span>Enabled <b>{String(value.enabled ?? '—')}</b></span></div><pre className="status-json">{JSON.stringify(value,null,2)}</pre></section>)}</div><section className="panel module-panel"><div className="panel-head"><h2>Infrastructure envelope</h2></div><div className="module-stats"><span>Graph nodes <b>{graph.nodes.length}</b></span><span>Graph edges <b>{graph.edges.length}</b></span><span>Displayed devices <b>{devices.length}</b></span></div></section>{feedback}</>;

  if (active === 'Universe Explorer') return <>{heading}<section className="panel explorer-panel"><div className="panel-head"><div><span className="eyebrow">GLOBAL SPATIAL GRAPH / UNIFIED ASSET TOPOLOGY</span><h2>Infrastructure universe</h2></div><span className="panel-tag">INTERACTIVE 3D EXPLORER</span></div><div className="explorer-scene"><GraphMiniScene graph={graph} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>{graph.nodes.length} GRAPH NODES / {graph.edges.length} EDGES</span><small>RENDERING UP TO 120 NODES · SELECT TO INSPECT</small></div>{selectedAsset && <div className="scene-selection"><span>SELECTED NODE</span><b>{graph.nodes.find(n=>n.id===selectedAsset)?.label || selectedAsset}</b><small>{graph.nodes.find(n=>n.id===selectedAsset)?.kind.replaceAll('_',' ')}</small><button onClick={()=>setSelectedAsset(null)}>CLEAR SELECTION</button></div>}</div></section><div className="module-stats"><span>Online assets <b>{graph.nodes.filter(n=>n.status==='online').length}</b></span><span>Maintenance <b>{graph.nodes.filter(n=>n.status==='maintenance').length}</b></span><span>Relationships <b>{graph.edges.length}</b></span></div>{feedback}</>;

  if (active === 'Transportation') {
    const selected=devices.find(d=>d.device_id===selectedAsset)||null;
    return <>{heading}<section className="panel transport-panel"><div className="panel-head"><div><span className="eyebrow">CONNECTED MOBILITY / ROUTE NETWORK 01</span><h2>Transportation · fleet and roadside telemetry</h2></div><span className="panel-tag">INTERACTIVE 3D TRANSIT MAP</span></div><div className="transport-scene"><TransportScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>ROUTE NETWORK / 01</span><small>SELECT VEHICLE NODES · ORBIT · ZOOM</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,16)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>SYNTHETIC TRANSPORT MODEL</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Fleet asset inspector</h2><Radio size={18}/></div>{selected?<><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>Location <b>{selected.location}</b></span></div><div className="module-form"><button className="button outline" onClick={toggleSelectedAssetState} disabled={busy}><Power size={14}/> Toggle online / maintenance</button></div></>:<p className="module-copy">Select a virtual fleet or roadside asset to inspect its current state.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>Mobility telemetry coverage</h2><Activity size={18}/></div><div className="module-stats"><span>Online assets <b>{devices.filter(d=>d.status==='online').length}</b></span><span>Traffic sensors <b>{devices.filter(d=>d.device_type==='traffic_sensor').length}</b></span><span>Graph edges <b>{graph.edges.length}</b></span></div><p className="module-copy">The scene models a virtual route grid and telemetry-enabled fleet assets. Traffic flow uses a reduced-order Greenshields speed-density model with synthetic rush-hour demand; route optimization and individual vehicle dynamics remain future extensions.</p></section></div>{feedback}</>;
  }

  if (active === 'Smart Buildings') {
    const selected=devices.find(d=>d.device_id===selectedAsset)||null;
    return <>{heading}<section className="panel building-panel"><div className="panel-head"><div><span className="eyebrow">BUILDING DIGITAL TWIN / TOWER A</span><h2>Building systems · multi-floor spatial twin</h2></div><span className="panel-tag">INTERACTIVE 3D CROSS-SECTION</span></div><div className="building-scene"><BuildingScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>TOWER A / FLOORS 01–03</span><small>SELECT SENSOR NODES · ORBIT · ZOOM</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,15)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>SIMULATED BUILDING SYSTEMS</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Floor asset inspector</h2><Wrench size={18}/></div>{selected?<><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>Reading <b>{Object.values(selected.telemetry)[0]?.toFixed(2)??'—'}</b></span></div><div className="module-form"><button className="button outline" onClick={toggleSelectedAssetState} disabled={busy}><Power size={14}/> Toggle online / maintenance</button></div></>:<p className="module-copy">Select a sensor marker inside the building cross-section to inspect its live virtual telemetry.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>Building services index</h2><Activity size={18}/></div><div className="module-stats"><span>Temperature <b>{devices.filter(d=>d.device_type==='temperature_sensor').length}</b></span><span>Humidity <b>{devices.filter(d=>d.device_type==='humidity_sensor').length}</b></span><span>Energy <b>{devices.filter(d=>d.device_type==='energy_meter').length}</b></span><span>Occupancy <b>{devices.filter(d=>d.device_type==='occupancy_sensor').length}</b></span></div><p className="module-copy">The current twin visualizes multi-floor asset placement. Building telemetry now includes a reduced-order thermal RC response, occupancy schedule and HVAC-related demand proxy; site calibration and control optimization remain future extensions.</p></section></div>{feedback}</>;
  }

  if (active === 'Agriculture') {
    const selected = devices.find(d => d.device_id === selectedAsset) || null;
    return <>{heading}<section className="panel farm-panel"><div className="panel-head"><div><span className="eyebrow">PRECISION AGRICULTURE MODEL / FIELD A</span><h2>Agri-field · sensorized crop and irrigation plots</h2></div><span className="panel-tag">INTERACTIVE 3D FIELD</span></div><div className="farm-scene"><FarmScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>FIELD A / PLOT GRID</span><small>SELECT PLOTS · ORBIT · ZOOM</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,16)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>SYNTHETIC AGRICULTURE MODEL</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Field sensor inspector</h2><Activity size={18}/></div>{selected ? <><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>Reading <b>{Object.values(selected.telemetry)[0]?.toFixed(2) ?? '—'}</b></span></div><div className="module-form"><button className="button outline" onClick={toggleSelectedAssetState} disabled={busy}><Power size={14}/> Toggle online / maintenance</button></div></> : <p className="module-copy">Select a field plot to inspect its virtual sensor and telemetry value.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>Field telemetry coverage</h2><Waves size={18}/></div><div className="module-stats"><span>Soil moisture <b>{devices.filter(d=>d.device_type==='soil_moisture_sensor').length}</b></span><span>Humidity <b>{devices.filter(d=>d.device_type==='humidity_sensor').length}</b></span><span>Temperature <b>{devices.filter(d=>d.device_type==='temperature_sensor').length}</b></span><span>Flow <b>{devices.filter(d=>d.device_type==='flow_sensor').length}</b></span></div><p className="module-copy">The scene links virtual sensor nodes to field plots. Soil-moisture sensors use a bounded water-balance and evapotranspiration model; crop growth stages and irrigation scheduling remain future calibrated extensions.</p></section></div>{feedback}</>;
  }

  if (active === 'Water Systems') {
    const selected = devices.find(d => d.device_id === selectedAsset) || null;
    return <>{heading}<section className="panel water-panel"><div className="panel-head"><div><span className="eyebrow">HYDRAULIC NETWORK MODEL / BASIN 01</span><h2>Water systems · reservoir and pipeline topology</h2></div><span className="panel-tag">INTERACTIVE 3D NETWORK</span></div><div className="water-scene"><WaterScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>WATER BASIN / 01</span><small>SELECT TANKS · ORBIT · ZOOM</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,12)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>SIMULATED FLOW NETWORK</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Hydraulic asset inspector</h2><Activity size={18}/></div>{selected ? <><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>Reading <b>{Object.values(selected.telemetry)[0]?.toFixed(2) ?? '—'}</b></span></div><div className="module-form"><button className="button outline" onClick={toggleSelectedAssetState} disabled={busy}><Power size={14}/> Toggle online / maintenance</button></div></> : <p className="module-copy">Select a virtual reservoir or sensor to inspect its latest reading and state.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>Hydraulic telemetry coverage</h2><Radio size={18}/></div><div className="module-stats"><span>Flow sensors <b>{devices.filter(d=>d.device_type==='flow_sensor').length}</b></span><span>Pressure sensors <b>{devices.filter(d=>d.device_type==='pressure_sensor').length}</b></span><span>Graph links <b>{graph.edges.length}</b></span></div><p className="module-copy">The scene visualizes virtual tank assets and connected sensor records. Pressure and flow telemetry use reduced-order pump-head and demand relationships; calibrated pipe-network hydraulics and water-quality chemistry remain future extensions.</p></section></div>{feedback}</>;
  }

  if (active === 'Energy Grid') {
    const selected = devices.find(d => d.device_id === selectedAsset) || null;
    return <>{heading}<section className="panel energy-panel"><div className="panel-head"><div><span className="eyebrow">POWER DISTRIBUTION MODEL / GRID SECTOR 01</span><h2>Energy grid · virtual substation network</h2></div><span className="panel-tag">INTERACTIVE 3D GRID</span></div><div className="energy-scene"><EnergyGridScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>GRID SECTOR / 01</span><small>SELECT NODES · ORBIT · ZOOM</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,18)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>SIMULATED NETWORK TOPOLOGY</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Grid asset inspector</h2><Power size={18}/></div>{selected ? <><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>Telemetry <b>{Object.values(selected.telemetry)[0]?.toFixed(2) ?? '—'}</b></span></div><div className="module-form"><button className="button outline" onClick={toggleSelectedAssetState} disabled={busy}><Power size={14}/> Toggle online / maintenance</button></div></> : <p className="module-copy">Select a virtual grid node to inspect its sensor class, latest reading and simulated health.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>Grid composition</h2><Activity size={18}/></div><div className="module-stats"><span>Energy meters <b>{devices.filter(d=>d.device_type==='energy_meter').length}</b></span><span>Pressure sensors <b>{devices.filter(d=>d.device_type==='pressure_sensor').length}</b></span><span>Graph edges <b>{graph.edges.length}</b></span></div><p className="module-copy">This view is a topology and telemetry visualization. Energy telemetry includes diurnal demand and HVAC-related load proxies; electrical load flow, grid frequency dynamics and protection coordination remain future extensions.</p></section></div>{feedback}</>;
  }

  if (active === 'Smart City') {
    const selected = devices.find(d => d.device_id === selectedAsset) || null;
    return <>{heading}<section className="panel city-panel"><div className="panel-head"><div><span className="eyebrow">METROPOLITAN DIGITAL FABRIC / DISTRICT 01</span><h2>Smart city · sensorized urban model</h2></div><span className="panel-tag">INTERACTIVE 3D CITY</span></div><div className="city-scene"><CityScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>URBAN GRID / DISTRICT A</span><small>SELECT BUILDINGS · ORBIT · ZOOM</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,20)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>NOT A REAL CITY MODEL</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Urban asset inspector</h2><Boxes size={18}/></div>{selected ? <><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>District <b>{selected.location}</b></span></div><div className="module-form"><button className="button outline" onClick={() => runAction(async () => { const next = selected.status === 'online' ? 'maintenance' : 'online'; const response = await fetch(api + `/api/v1/devices/${selected.device_id}/state`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({status:next}) }); if (!response.ok) throw new Error('State update failed'); await refresh(); })}><Power size={14}/> Toggle virtual asset state</button></div></> : <p className="module-copy">Select a building node to inspect its assigned virtual sensor and district state.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>City systems index</h2><Activity size={18}/></div><div className="module-stats"><span>Environmental sensors <b>{devices.filter(d => ['air_quality_sensor','humidity_sensor','temperature_sensor'].includes(d.device_type)).length}</b></span><span>Connected nodes <b>{graph.nodes.length}</b></span><span>Relationships <b>{graph.edges.length}</b></span></div><p className="module-copy">The current city scene visualizes the live shared virtual asset registry. Traffic sensor records use a reduced-order speed-density-flow model; district zoning and spatial environmental transport remain future extensions.</p></section></div>{feedback}</>;
  }

  if (active === 'Predictive Maintenance') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Condition-based risk overview</h2><Gauge size={18}/></div><div className="big-number">{maintenance.filter(item => item.risk_level === 'high').length}<small>HIGH-RISK VIRTUAL ASSETS</small></div><div className="module-stats"><span>Watch list <b>{maintenance.filter(item => item.risk_level === 'watch').length}</b></span><span>Assets analyzed <b>{maintenance.length}</b></span><span>With telemetry samples <b>{maintenance.filter(item => item.samples_analyzed > 0).length}</b></span></div></section><section className="panel module-panel"><div className="panel-head"><h2>Scoring model</h2><Activity size={18}/></div><p className="module-copy">The current explainable heuristic combines device health score, retained anomaly events, operating state, upstream dependency degradation and recent telemetry trend. It is a condition-based risk indicator, not a trained failure-prediction model or a certified maintenance recommendation.</p><button className="button subtle" onClick={() => runAction(async () => { const r = await fetch(api + '/api/v1/maintenance/insights?limit=100'); setMaintenance((await r.json()).items || []); })}><RefreshCw size={14}/> Recalculate risk</button></section></div><section className="panel module-panel"><div className="panel-head"><h2>Asset condition ranking</h2><span className="panel-tag">RULE-BASED / EXPLAINABLE</span></div><div className="table-wrap"><table><thead><tr><th>ASSET</th><th>STATE</th><th>DEPENDENCY</th><th>UPSTREAM</th><th>HEALTH</th><th>RISK</th><th>ANOMALIES</th><th>SAMPLES</th><th>TREND / SAMPLE</th></tr></thead><tbody>{maintenance.map(item => <tr key={item.device_id}><td><b>{item.name}</b><small>{item.device_id} · {item.location}</small></td><td>{item.status}</td><td>{item.dependency_state}</td><td>{item.upstream_dependencies}</td><td>{item.health_score}%</td><td><span className={'risk-pill ' + item.risk_level}>{item.risk_level.toUpperCase()} · {item.risk_score}</span></td><td>{item.recent_anomalies}</td><td>{item.samples_analyzed}</td><td className="mono">{item.trend_per_sample}</td></tr>)}</tbody></table></div></section>{feedback}</>;

  if (active === 'Industrial Twin') {
    const selected = devices.find(d => d.device_id === selectedAsset) || null;
    return <>{heading}<section className="panel factory-panel"><div className="panel-head"><div><span className="eyebrow">SPATIAL INDUSTRIAL MODEL / PLANT A</span><h2>Factory floor · live virtual assets</h2></div><span className="panel-tag">INTERACTIVE 3D TWIN</span></div><div className="factory-scene"><FactoryScene devices={devices} selected={selectedAsset} onSelect={setSelectedAsset}/><div className="scene-overlay top-left"><span>PLANT A / LEVEL 01</span><small>ORBIT · ZOOM · SELECT EQUIPMENT</small></div><div className="scene-overlay bottom-right"><span>{Math.min(devices.length,16)} ASSETS RENDERED / {devices.length} IN REGISTRY</span><small>SIMULATED INDUSTRIAL ENVIRONMENT</small></div></div></section><div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Asset inspection</h2><Wrench size={18}/></div>{selected ? <><div className="big-number">{selected.name}<small>{selected.device_id} · {selected.device_type}</small></div><div className="module-stats"><span>State <b>{selected.status}</b></span><span>Health <b>{selected.health_score}%</b></span><span>Site <b>{selected.location}</b></span></div><div className="module-form"><button className="button outline" onClick={() => runAction(async () => { const next = selected.status === 'online' ? 'maintenance' : 'online'; const response = await fetch(api + `/api/v1/devices/${selected.device_id}/state`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({status:next}) }); if (!response.ok) throw new Error('State update failed'); await refresh(); })}><Power size={14}/> Toggle online / maintenance</button></div></> : <p className="module-copy">Select a machine in the 3D plant to inspect its identity, telemetry class, health score and simulated operating state.</p>}</section><section className="panel module-panel"><div className="panel-head"><h2>Plant telemetry</h2><Activity size={18}/></div><div className="module-stats">{['temperature_sensor','vibration_sensor','energy_meter','pressure_sensor'].map(type => <span key={type}>{type.replaceAll('_',' ')} <b>{devices.filter(d => d.device_type === type).length}</b></span>)}</div><p className="module-copy">The 3D floor uses registered virtual sensors from the same infrastructure graph as the command centre. Start the simulation to animate live operating values.</p></section></div>{feedback}</>;
  }

  if (active === 'Device Registry') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Register a virtual asset</h2><Boxes size={18}/></div><div className="module-form"><label>DEVICE NAME<input value={deviceName} onChange={e => setDeviceName(e.target.value)}/></label><label>DEVICE CLASS<select value={deviceType} onChange={e => setDeviceType(e.target.value)}>{['temperature_sensor','humidity_sensor','pressure_sensor','vibration_sensor','energy_meter','flow_sensor','air_quality_sensor','soil_moisture_sensor','occupancy_sensor','traffic_sensor'].map(v => <option key={v}>{v}</option>)}</select></label><label>LOCATION / SITE<input value={location} onChange={e => setLocation(e.target.value)}/></label><button className="button primary" onClick={addDevice} disabled={busy}><Plus size={15}/> Register device</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Registry composition</h2><Database size={18}/></div><div className="big-number">{graph.nodes.length.toLocaleString()}<small>SHARED GRAPH NODES</small></div><div className="module-stats"><span>Online <b>{devices.filter(d => d.status === 'online').length}</b></span><span>Offline <b>{devices.filter(d => d.status === 'offline').length}</b></span><span>Dependency degraded <b>{graph.nodes.filter(n => n.dependency_state === 'degraded').length}</b></span><span>Edges <b>{graph.edges.length}</b></span></div></section></div><section className="panel module-panel"><div className="panel-head"><div><h2>Registered devices · {filteredRegistry.length} matches / {graph.nodes.length} total</h2><small>LOADED {registryItems.length} · PAGE {registryPage + 1} OF {registryPages}</small></div><div className="searchbox"><Search size={14}/><input value={registryFilter} onChange={e => {setRegistryFilter(e.target.value);setRegistryPage(0);}} placeholder="Filter loaded devices"/></div><button className="button subtle" onClick={() => runAction(async () => { const r = await fetch(api + "/api/v1/devices?limit=1000"); setRegistryItems((await r.json()).items || []); await refresh(); })}><RefreshCw size={14}/> Refresh registry</button></div><div className="table-wrap"><table><thead><tr><th>ASSET</th><th>CLASS</th><th>SITE</th><th>STATE</th><th>HEALTH</th><th>DEPENDENCY</th><th>UPSTREAM</th></tr></thead><tbody>{visibleRegistry.map(d => <tr key={d.device_id}><td><b>{d.name}</b><small>{d.device_id}</small></td><td>{d.device_type}</td><td>{d.location}</td><td>{d.status}</td><td>{d.health_score}%</td><td>{d.dependency_state || "healthy"}</td><td>{d.upstream_dependencies?.length || 0}</td></tr>)}</tbody></table></div><div className="registry-pagination"><span>Showing {visibleRegistry.length} of {filteredRegistry.length} loaded matches</span><div><button className="button subtle" disabled={registryPage===0} onClick={()=>setRegistryPage(p=>Math.max(0,p-1))}>Previous</button><button className="button subtle" disabled={registryPage>=registryPages-1} onClick={()=>setRegistryPage(p=>Math.min(registryPages-1,p+1))}>Next</button></div></div></section>{feedback}</>;

  if (active === 'Network Studio') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Topology connection editor · first 1,000 nodes</h2><Cable size={18}/></div><div className="module-form"><label>SOURCE NODE<select value={source} onChange={e => setSource(e.target.value)}><option value="">Select source</option>{graph.nodes.slice(0,1000).map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>TARGET NODE<select value={target} onChange={e => setTarget(e.target.value)}><option value="">Select target</option>{graph.nodes.slice(0,1000).map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label><button className="button primary" onClick={connectNodes} disabled={busy || !source || !target || source === target}>Create dependency edge</button><p className="module-copy">The source feeds the target. If an upstream source becomes unavailable or degraded, downstream dependency health propagates through the graph. Cycles are rejected so recovery remains deterministic.</p></div></section><section className="panel module-panel"><div className="panel-head"><h2>Graph topology</h2><Activity size={18}/></div><div className="big-number">{graph.edges.length.toLocaleString()}<small>ACTIVE RELATIONSHIPS</small></div><div className="module-stats"><span>Nodes <b>{graph.nodes.length}</b></span><span>Average degree <b>{graph.nodes.length ? (graph.edges.length / graph.nodes.length).toFixed(2) : '0.00'}</b></span></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Recent graph edges</h2></div><div className="event-list">{graph.edges.slice(-30).reverse().map((edge,i) => <div className="event-row" key={edge.source + edge.target + i}><Cable size={14}/><span>{graph.nodes.find(n => n.id === edge.source)?.label || edge.source}</span><b>→</b><span>{graph.nodes.find(n => n.id === edge.target)?.label || edge.target}</span></div>)}</div></section>{feedback}</>;

  if (active === 'Telemetry Engine') return <>{heading}<div className="module-grid"><section className="panel module-panel chart-panel"><div className="panel-head"><h2>Telemetry signal trace</h2><Activity size={18}/></div><div className="chart-wrap">{chartPoints ? <svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="telemetryStroke"><stop offset="0%" stopColor="#61e3ff"/><stop offset="100%" stopColor="#a17aff"/></linearGradient></defs><polyline points={chartPoints} fill="none" stroke="url(#telemetryStroke)" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/></svg> : <div className="empty">No telemetry samples yet. Start the simulation to populate the signal history.</div>}</div><div className="module-stats"><span>Visible samples <b>{latestSamples.length}</b></span><span>Retained samples <b>{samples.length}</b></span><span>Latest metric <b>{latestSamples.at(-1)?.metric || '—'}</b></span></div></section><section className="panel module-panel"><div className="panel-head"><h2>Stream controls</h2><Radio size={18}/></div><p className="module-copy">Samples are generated by the shared simulation engine. The API retains a bounded rolling history for this process.</p><button className="button subtle" onClick={() => runAction(async () => { const r = await fetch(api + '/api/v1/telemetry/history?limit=1000'); const v = await r.json(); setSamples(v.items || []); })}><RefreshCw size={14}/> Reload history</button></section></div><section className="panel module-panel"><div className="panel-head"><h2>Latest telemetry records</h2></div><div className="table-wrap"><table><thead><tr><th>DEVICE</th><th>METRIC</th><th>VALUE</th><th>QUALITY</th><th>TIME</th></tr></thead><tbody>{samples.slice(-30).reverse().map((s,i) => <tr key={s.device_id + s.timestamp + i}><td>{s.device_id}</td><td>{s.metric}</td><td>{s.value.toFixed(3)} {s.unit}</td><td>{s.quality}</td><td>{new Date(s.timestamp * 1000).toLocaleTimeString()}</td></tr>)}</tbody></table></div></section>{feedback}</>;

  if (active === 'Security Observatory') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>MQTT command channel</h2><ShieldAlert size={18}/></div><div className="big-number">{mqttStatus.connected ? 'CONNECTED' : mqttStatus.enabled ? 'RECONNECTING' : 'DISABLED'}<small>LOCAL BROKER LINK STATUS</small></div><div className="module-stats"><span>Commands received <b>{String(mqttStatus.commands_received ?? 0)}</b></span><span>Rejected / failed <b>{String(mqttStatus.failures ?? 0)}</b></span><span>Host configured <b>{String(mqttStatus.configured ?? false)}</b></span></div></section><section className="panel module-panel"><div className="panel-head"><h2>Security boundary</h2><ShieldAlert size={18}/></div><p className="module-copy">MQTT commands are validated against a strict virtual-state allowlist and payload-size limit. The deployment template does not expose a public broker. No physical device control or industrial controller integration is present.</p></section></div><section className="panel module-panel"><div className="panel-head"><h2>Operational audit stream</h2></div><div className="event-list">{events.filter(event=>event.event_type.includes('state')||event.event_type.includes('anomaly')||event.event_type.includes('command')||event.event_type.includes('graph')).map(event=><div className="event-row" key={event.event_id}><span className={event.event_type.includes('anomaly')?'event-mark warning':'event-mark'}/><b>{event.event_type}</b><span>{event.device_id||'SYSTEM'}</span><time>{new Date(event.timestamp*1000).toLocaleTimeString()}</time></div>)}</div></section>{feedback}</>;

  if (active === 'Reliability Lab') {
    const online=devices.filter(device=>device.status==='online').length;
    const averageHealth=devices.length?devices.reduce((sum,device)=>sum+device.health_score,0)/devices.length:0;
    const lowestHealth=[...devices].sort((a,b)=>a.health_score-b.health_score).slice(0,12);
    return <>{heading}<div className="metric-grid"><MetricCard icon={<Activity/>} label="LOADED FLEET AVAILABILITY" value={(devices.length?online/devices.length*100:0).toFixed(1)+'%'} foot="First 100 device records"/><MetricCard icon={<Gauge/>} label="MEAN HEALTH SCORE" value={averageHealth.toFixed(1)} foot="Current virtual health index"/><MetricCard icon={<AlertTriangle/>} label="RECENT STATE EVENTS" value={events.filter(event=>event.event_type==='device.state_changed').length.toString()} foot="Retained event window"/><MetricCard icon={<Boxes/>} label="GRAPH RELATIONSHIPS" value={graph.edges.length.toString()} foot="Directed virtual edges"/></div><section className="panel module-panel"><div className="panel-head"><h2>Lowest health assets</h2><span className="panel-tag">CONDITION WATCHLIST</span></div><div className="table-wrap"><table><thead><tr><th>ASSET</th><th>STATE</th><th>HEALTH</th><th>LOCATION</th><th>TELEMETRY</th></tr></thead><tbody>{lowestHealth.map(device=><tr key={device.device_id}><td><b>{device.name}</b><small>{device.device_id}</small></td><td>{device.status}</td><td>{device.health_score}%</td><td>{device.location}</td><td className="mono">{Object.entries(device.telemetry).map(([key,value])=>key+' '+value.toFixed(2)).join(' · ')}</td></tr>)}</tbody></table></div><p className="module-copy">Availability and mean health are calculated from the first 100 loaded devices, not the full graph. Use Predictive Maintenance for the API's ranked condition-based risk estimates.</p></section>{feedback}</>;
  }

  if (active === 'Anomaly Lab') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Controlled anomaly injection</h2><ShieldAlert size={18}/></div><p className="module-copy">Inject an explicit synthetic outlier into a virtual sensor to test event handling and configured automation rules.</p><div className="module-form"><label>SELECT VIRTUAL DEVICE<select id="anomaly-device">{devices.map(d => <option key={d.device_id} value={d.device_id}>{d.name} · {d.device_id}</option>)}</select></label><button className="button primary" disabled={busy || !devices.length} onClick={() => runAction(async () => { const id = (document.getElementById('anomaly-device') as HTMLSelectElement).value; await fetch(api + `/api/v1/devices/${id}/inject-anomaly`, { method: 'POST' }); const r = await fetch(api + '/api/v1/events?limit=150'); setEvents((await r.json()).items || []); await refresh(); setNotice('Synthetic anomaly injected and recorded in the event stream.'); })}><AlertTriangle size={15}/> Inject test anomaly</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Event classification</h2><Activity size={18}/></div><div className="big-number">{events.filter(e => e.event_type === 'telemetry.anomaly').length}<small>ANOMALY EVENTS IN CURRENT WINDOW</small></div><div className="module-stats"><span>All events <b>{events.length}</b></span><span>Device state changes <b>{events.filter(e => e.event_type === 'device.state_changed').length}</b></span></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Event stream</h2><button className="button subtle" onClick={() => runAction(async () => { const r = await fetch(api + '/api/v1/events?limit=150'); setEvents((await r.json()).items || []); })}><RefreshCw size={14}/> Refresh</button></div><div className="event-list">{events.map(event => <div className="event-row" key={event.event_id}><span className={event.event_type.includes('anomaly') ? 'event-mark warning' : 'event-mark'}></span><b>{event.event_type}</b><span>{event.device_id || 'SYSTEM'}</span><time>{new Date(event.timestamp * 1000).toLocaleTimeString()}</time></div>)}</div></section>{feedback}</>;

  if (active === 'Automation Studio') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Rule composer</h2><Workflow size={18}/></div><div className="module-form"><label>RULE NAME<input value={ruleName} onChange={e => setRuleName(e.target.value)}/></label><label>TELEMETRY METRIC<select value={metric} onChange={e => setMetric(e.target.value)}>{['temperature','humidity','pressure','vibration','power','flow','air_quality','soil_moisture','occupancy','traffic_flow'].map(v => <option key={v}>{v}</option>)}</select></label><label>CONDITION<select value={operator} onChange={e => setOperator(e.target.value)}><option value="gt">Greater than</option><option value="lt">Less than</option></select></label><label>THRESHOLD<input type="number" value={threshold} onChange={e => setThreshold(e.target.value)}/></label><label>ACTION<select value={action} onChange={e => setAction(e.target.value)}><option value="raise_alert">Raise alert event</option><option value="set_maintenance">Set virtual device to maintenance</option></select></label><button className="button primary" onClick={createRule} disabled={busy}><Plus size={15}/> Activate rule</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Execution model</h2><Workflow size={18}/></div><p className="module-copy">Rules are evaluated against each simulated sample. Triggered actions are written to the shared event stream; maintenance actions affect only virtual device state.</p><div className="big-number">{rules.length}<small>CONFIGURED RULES</small></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Active automation rules</h2></div><div className="event-list">{rules.map(rule => <div className="event-row" key={rule.rule_id}><span className="event-mark"/><b>{rule.name}</b><span>{rule.metric} {rule.operator} {rule.threshold}</span><span>{rule.action}</span><time>{rule.trigger_count} triggers</time></div>)}</div></section>{feedback}</>;

  if (active === 'Dataset Generator') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Telemetry dataset synthesizer</h2><Database size={18}/></div><div className="module-form"><label>METRIC PROFILE<select value={metric} onChange={e => setMetric(e.target.value)}>{['temperature','humidity','pressure','vibration','power','flow','soil_moisture','occupancy','traffic_flow'].map(v => <option key={v}>{v}</option>)}</select></label><label>ROW COUNT (MAX 50,000)<input type="number" min="1" max="50000" value={datasetCount} onChange={e => setDatasetCount(e.target.value)}/></label><button className="button primary" onClick={downloadDataset}><Download size={15}/> Generate CSV dataset</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Dataset methodology</h2><Activity size={18}/></div><p className="module-copy">Samples use a smooth periodic baseline plus bounded random noise. They are synthetic training and testing material, not real-world sensor observations or a validated industrial process model.</p></section></div>{feedback}</>;

  if (active === 'Performance Lab') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Client-side compute microbenchmark</h2><Gauge size={18}/></div><div className="module-form"><label>NUMERIC ITERATIONS (1K–1M)<input type="number" value={benchmarkCount} onChange={e => setBenchmarkCount(e.target.value)}/></label><button className="button primary" onClick={runBenchmark}><Play size={15}/> Run microbenchmark</button></div>{benchmark && <div className="big-number">{benchmark.rate.toLocaleString()}<small>ITERATIONS / SECOND · {benchmark.duration.toFixed(2)} MS FOR {benchmark.count.toLocaleString()} ITERATIONS</small></div>}</section><section className="panel module-panel"><div className="panel-head"><h2>Benchmark integrity</h2><Activity size={18}/></div><p className="module-copy">This browser test measures a JavaScript numeric loop only. For real simulator throughput, run the backend benchmark locally from the backend directory:</p><div className="benchmark-command"><code>python scripts/benchmark.py --device-counts 100 1000 5000 10000 20000 50000 --ticks 10</code></div><p className="module-copy">The CLI reports generated telemetry samples per second plus mean and p95 tick latency. Results depend on your CPU, Python build and device count; they are not cloud capacity guarantees.</p></section></div>{feedback}</>;

  const stats = active === 'Energy Grid' ? ['Generation telemetry','Distribution nodes','Demand response'] : active === 'Smart City' ? ['District infrastructure','Environmental signals','Mobility telemetry'] : active === 'Agriculture' ? ['Soil telemetry','Irrigation network','Weather sensors'] : active === 'Water Systems' ? ['Flow telemetry','Pressure zones','Quality sensors'] : active === 'Industrial Twin' ? ['Asset state model','Sensor channels','Maintenance signals'] : ['Virtual assets','Telemetry channels','Graph relationships'];
  return <>{heading}<div className="module-grid">{stats.map((s,i) => <section className="panel module-panel domain-card" key={s}><span className="eyebrow">DOMAIN SUBSYSTEM / 0{i+1}</span><h2>{s}</h2><p>This subsystem is mapped to the shared virtual infrastructure model. Select connected devices in Device Registry and Network Studio; simulation telemetry is available through Telemetry Engine.</p><div className="domain-value">{[graph.nodes.length, samples.length, graph.edges.length][i]}</div></section>)}</div><section className="panel module-panel"><div className="panel-head"><h2>Shared infrastructure snapshot</h2><button className="button subtle" onClick={refresh}><RefreshCw size={14}/> Refresh</button></div><div className="module-stats"><span>Virtual devices <b>{graph.nodes.length}</b></span><span>Relationships <b>{graph.edges.length}</b></span><span>Online devices <b>{devices.filter(d => d.status === 'online').length}</b></span></div><p className="module-copy">This domain workspace is currently a connected exploration surface, not yet a calibrated domain-specific digital twin. Specialized physics, constraints and workflows are planned for its next implementation stage.</p></section>{feedback}</>;
}

function MetricCard({ icon, label, value, foot }: { icon: ReactNode; label: string; value: string; foot: string }) {
  return <div className="metric panel"><div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-spark">◌</span></div><strong>{value}</strong><label>{label}</label><small>{foot}</small></div>;
}
