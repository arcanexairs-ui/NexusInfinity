import { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, Boxes, Cable, Database, Gauge, Plus, RefreshCw, ShieldAlert, Download, Play, Radio, Workflow } from 'lucide-react';

type Device = { device_id: string; name: string; device_type: string; status: string; location: string; telemetry: Record<string, number>; health_score: number };
type Graph = { nodes: { id: string; label: string; kind: string; status: string; location: string }[]; edges: { source: string; target: string; kind: string }[] };
type Props = { active: string; devices: Device[]; graph: Graph; api: string; refresh: () => Promise<void> };
type EventRecord = { event_id: string; event_type: string; device_id: string | null; timestamp: number; payload: Record<string, unknown> };
type Sample = { device_id: string; metric: string; value: number; unit: string; timestamp: number; quality: string };
type Rule = { rule_id: string; name: string; metric: string; operator: string; threshold: number; action: string; enabled: boolean; trigger_count: number };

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

export default function WorkspaceView({ active, devices, graph, api, refresh }: Props) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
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

  useEffect(() => {
    setNotice('');
    if (active === 'Anomaly Lab' || active === 'Security Observatory' || active === 'System Observatory' || active === 'Reliability Lab') {
      fetch(api + '/api/v1/events?limit=150').then(r => r.json()).then(v => setEvents(v.items || [])).catch(() => setEvents([]));
    }
    if (active === 'Telemetry Engine' || active === 'Data Science Lab') {
      fetch(api + '/api/v1/telemetry/history?limit=1000').then(r => r.json()).then(v => setSamples(v.items || [])).catch(() => setSamples([]));
    }
    if (active === 'Automation Studio') {
      fetch(api + '/api/v1/automation/rules').then(r => r.json()).then(v => setRules(v.items || [])).catch(() => setRules([]));
    }
  }, [active, api, devices.length, graph.edges.length]);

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

  function downloadDataset() {
    const count = Math.max(1, Math.min(50000, Number(datasetCount) || 500));
    const rows = ['sample_id,metric,value,unit,timestamp,quality'];
    const configs: Record<string, [number, number, string]> = { temperature: [22, 8, 'C'], humidity: [48, 18, '%'], pressure: [101.3, 7, 'kPa'], vibration: [2.4, 1.1, 'mm/s'], power: [12, 5, 'kW'], flow: [35, 12, 'L/min'] };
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

  const heading = <div className="module-intro"><div className="eyebrow">NEXUS WORKSPACE / LIVE SHARED DATA</div><h2>{active}</h2><p>{descriptions[active] || 'A specialized environment connected to the NEXUS shared infrastructure model.'}</p></div>;
  const feedback = notice && <div className="module-notice">{notice}</div>;

  if (active === 'Device Registry') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Register a virtual asset</h2><Boxes size={18}/></div><div className="module-form"><label>DEVICE NAME<input value={deviceName} onChange={e => setDeviceName(e.target.value)}/></label><label>DEVICE CLASS<select value={deviceType} onChange={e => setDeviceType(e.target.value)}>{['temperature_sensor','humidity_sensor','pressure_sensor','vibration_sensor','energy_meter','flow_sensor','air_quality_sensor'].map(v => <option key={v}>{v}</option>)}</select></label><label>LOCATION / SITE<input value={location} onChange={e => setLocation(e.target.value)}/></label><button className="button primary" onClick={addDevice} disabled={busy}><Plus size={15}/> Register device</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Registry composition</h2><Database size={18}/></div><div className="big-number">{graph.nodes.length.toLocaleString()}<small>SHARED GRAPH NODES</small></div><div className="module-stats"><span>Online <b>{devices.filter(d => d.status === 'online').length}</b></span><span>Offline <b>{devices.filter(d => d.status === 'offline').length}</b></span><span>Edges <b>{graph.edges.length}</b></span></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Registered devices</h2><button className="button subtle" onClick={refresh}><RefreshCw size={14}/> Refresh registry</button></div><div className="table-wrap"><table><thead><tr><th>ASSET</th><th>CLASS</th><th>SITE</th><th>STATE</th><th>HEALTH</th></tr></thead><tbody>{devices.map(d => <tr key={d.device_id}><td><b>{d.name}</b><small>{d.device_id}</small></td><td>{d.device_type}</td><td>{d.location}</td><td>{d.status}</td><td>{d.health_score}%</td></tr>)}</tbody></table></div></section>{feedback}</>;

  if (active === 'Network Studio') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Topology connection editor</h2><Cable size={18}/></div><div className="module-form"><label>SOURCE NODE<select value={source} onChange={e => setSource(e.target.value)}><option value="">Select source</option>{graph.nodes.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label><label>TARGET NODE<select value={target} onChange={e => setTarget(e.target.value)}><option value="">Select target</option>{graph.nodes.map(n => <option key={n.id} value={n.id}>{n.label}</option>)}</select></label><button className="button primary" onClick={connectNodes} disabled={busy || !source || !target || source === target}>Create directed edge</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Graph topology</h2><Activity size={18}/></div><div className="big-number">{graph.edges.length.toLocaleString()}<small>ACTIVE RELATIONSHIPS</small></div><div className="module-stats"><span>Nodes <b>{graph.nodes.length}</b></span><span>Average degree <b>{graph.nodes.length ? (graph.edges.length / graph.nodes.length).toFixed(2) : '0.00'}</b></span></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Recent graph edges</h2></div><div className="event-list">{graph.edges.slice(-30).reverse().map((edge,i) => <div className="event-row" key={edge.source + edge.target + i}><Cable size={14}/><span>{graph.nodes.find(n => n.id === edge.source)?.label || edge.source}</span><b>→</b><span>{graph.nodes.find(n => n.id === edge.target)?.label || edge.target}</span></div>)}</div></section>{feedback}</>;

  if (active === 'Telemetry Engine' || active === 'Data Science Lab') return <>{heading}<div className="module-grid"><section className="panel module-panel chart-panel"><div className="panel-head"><h2>Telemetry signal trace</h2><Activity size={18}/></div><div className="chart-wrap">{chartPoints ? <svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="telemetryStroke"><stop offset="0%" stopColor="#61e3ff"/><stop offset="100%" stopColor="#a17aff"/></linearGradient></defs><polyline points={chartPoints} fill="none" stroke="url(#telemetryStroke)" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/></svg> : <div className="empty">No telemetry samples yet. Start the simulation to populate the signal history.</div>}</div><div className="module-stats"><span>Visible samples <b>{latestSamples.length}</b></span><span>Retained samples <b>{samples.length}</b></span><span>Latest metric <b>{latestSamples.at(-1)?.metric || '—'}</b></span></div></section><section className="panel module-panel"><div className="panel-head"><h2>Stream controls</h2><Radio size={18}/></div><p className="module-copy">Samples are generated by the shared simulation engine. The API retains a bounded rolling history for this process.</p><button className="button subtle" onClick={() => runAction(async () => { const r = await fetch(api + '/api/v1/telemetry/history?limit=1000'); const v = await r.json(); setSamples(v.items || []); })}><RefreshCw size={14}/> Reload history</button></section></div><section className="panel module-panel"><div className="panel-head"><h2>Latest telemetry records</h2></div><div className="table-wrap"><table><thead><tr><th>DEVICE</th><th>METRIC</th><th>VALUE</th><th>QUALITY</th><th>TIME</th></tr></thead><tbody>{samples.slice(-30).reverse().map((s,i) => <tr key={s.device_id + s.timestamp + i}><td>{s.device_id}</td><td>{s.metric}</td><td>{s.value.toFixed(3)} {s.unit}</td><td>{s.quality}</td><td>{new Date(s.timestamp * 1000).toLocaleTimeString()}</td></tr>)}</tbody></table></div></section>{feedback}</>;

  if (active === 'Anomaly Lab' || active === 'Security Observatory' || active === 'Reliability Lab') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Controlled anomaly injection</h2><ShieldAlert size={18}/></div><p className="module-copy">Inject an explicit synthetic outlier into a virtual sensor to test event handling and configured automation rules.</p><div className="module-form"><label>SELECT VIRTUAL DEVICE<select id="anomaly-device">{devices.map(d => <option key={d.device_id} value={d.device_id}>{d.name} · {d.device_id}</option>)}</select></label><button className="button primary" disabled={busy || !devices.length} onClick={() => runAction(async () => { const id = (document.getElementById('anomaly-device') as HTMLSelectElement).value; await fetch(api + `/api/v1/devices/${id}/inject-anomaly`, { method: 'POST' }); const r = await fetch(api + '/api/v1/events?limit=150'); setEvents((await r.json()).items || []); await refresh(); setNotice('Synthetic anomaly injected and recorded in the event stream.'); })}><AlertTriangle size={15}/> Inject test anomaly</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Event classification</h2><Activity size={18}/></div><div className="big-number">{events.filter(e => e.event_type === 'telemetry.anomaly').length}<small>ANOMALY EVENTS IN CURRENT WINDOW</small></div><div className="module-stats"><span>All events <b>{events.length}</b></span><span>Device state changes <b>{events.filter(e => e.event_type === 'device.state_changed').length}</b></span></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Event stream</h2><button className="button subtle" onClick={() => runAction(async () => { const r = await fetch(api + '/api/v1/events?limit=150'); setEvents((await r.json()).items || []); })}><RefreshCw size={14}/> Refresh</button></div><div className="event-list">{events.map(event => <div className="event-row" key={event.event_id}><span className={event.event_type.includes('anomaly') ? 'event-mark warning' : 'event-mark'}></span><b>{event.event_type}</b><span>{event.device_id || 'SYSTEM'}</span><time>{new Date(event.timestamp * 1000).toLocaleTimeString()}</time></div>)}</div></section>{feedback}</>;

  if (active === 'Automation Studio') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Rule composer</h2><Workflow size={18}/></div><div className="module-form"><label>RULE NAME<input value={ruleName} onChange={e => setRuleName(e.target.value)}/></label><label>TELEMETRY METRIC<select value={metric} onChange={e => setMetric(e.target.value)}>{['temperature','humidity','pressure','vibration','power','flow','air_quality'].map(v => <option key={v}>{v}</option>)}</select></label><label>CONDITION<select value={operator} onChange={e => setOperator(e.target.value)}><option value="gt">Greater than</option><option value="lt">Less than</option></select></label><label>THRESHOLD<input type="number" value={threshold} onChange={e => setThreshold(e.target.value)}/></label><label>ACTION<select value={action} onChange={e => setAction(e.target.value)}><option value="raise_alert">Raise alert event</option><option value="set_maintenance">Set virtual device to maintenance</option></select></label><button className="button primary" onClick={createRule} disabled={busy}><Plus size={15}/> Activate rule</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Execution model</h2><Workflow size={18}/></div><p className="module-copy">Rules are evaluated against each simulated sample. Triggered actions are written to the shared event stream; maintenance actions affect only virtual device state.</p><div className="big-number">{rules.length}<small>CONFIGURED RULES</small></div></section></div><section className="panel module-panel"><div className="panel-head"><h2>Active automation rules</h2></div><div className="event-list">{rules.map(rule => <div className="event-row" key={rule.rule_id}><span className="event-mark"/><b>{rule.name}</b><span>{rule.metric} {rule.operator} {rule.threshold}</span><span>{rule.action}</span><time>{rule.trigger_count} triggers</time></div>)}</div></section>{feedback}</>;

  if (active === 'Dataset Generator') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Telemetry dataset synthesizer</h2><Database size={18}/></div><div className="module-form"><label>METRIC PROFILE<select value={metric} onChange={e => setMetric(e.target.value)}>{['temperature','humidity','pressure','vibration','power','flow'].map(v => <option key={v}>{v}</option>)}</select></label><label>ROW COUNT (MAX 50,000)<input type="number" min="1" max="50000" value={datasetCount} onChange={e => setDatasetCount(e.target.value)}/></label><button className="button primary" onClick={downloadDataset}><Download size={15}/> Generate CSV dataset</button></div></section><section className="panel module-panel"><div className="panel-head"><h2>Dataset methodology</h2><Activity size={18}/></div><p className="module-copy">Samples use a smooth periodic baseline plus bounded random noise. They are synthetic training and testing material, not real-world sensor observations or a validated industrial process model.</p></section></div>{feedback}</>;

  if (active === 'Performance Lab') return <>{heading}<div className="module-grid"><section className="panel module-panel"><div className="panel-head"><h2>Client-side compute microbenchmark</h2><Gauge size={18}/></div><div className="module-form"><label>NUMERIC ITERATIONS (1K–1M)<input type="number" value={benchmarkCount} onChange={e => setBenchmarkCount(e.target.value)}/></label><button className="button primary" onClick={runBenchmark}><Play size={15}/> Run microbenchmark</button></div>{benchmark && <div className="big-number">{benchmark.rate.toLocaleString()}<small>ITERATIONS / SECOND · {benchmark.duration.toFixed(2)} MS FOR {benchmark.count.toLocaleString()} ITERATIONS</small></div>}</section><section className="panel module-panel"><div className="panel-head"><h2>Benchmark integrity</h2><Activity size={18}/></div><p className="module-copy">This isolated browser benchmark measures a JavaScript numeric loop on this device. It does not represent API throughput, MQTT capacity, GPU rendering performance or multi-device simulation scalability.</p></section></div>{feedback}</>;

  const stats = active === 'Energy Grid' ? ['Generation telemetry','Distribution nodes','Demand response'] : active === 'Smart City' ? ['District infrastructure','Environmental signals','Mobility telemetry'] : active === 'Agriculture' ? ['Soil telemetry','Irrigation network','Weather sensors'] : active === 'Water Systems' ? ['Flow telemetry','Pressure zones','Quality sensors'] : active === 'Industrial Twin' ? ['Asset state model','Sensor channels','Maintenance signals'] : ['Virtual assets','Telemetry channels','Graph relationships'];
  return <>{heading}<div className="module-grid">{stats.map((s,i) => <section className="panel module-panel domain-card" key={s}><span className="eyebrow">DOMAIN SUBSYSTEM / 0{i+1}</span><h2>{s}</h2><p>This subsystem is mapped to the shared virtual infrastructure model. Select connected devices in Device Registry and Network Studio; simulation telemetry is available through Telemetry Engine.</p><div className="domain-value">{[graph.nodes.length, samples.length, graph.edges.length][i]}</div></section>)}</div><section className="panel module-panel"><div className="panel-head"><h2>Shared infrastructure snapshot</h2><button className="button subtle" onClick={refresh}><RefreshCw size={14}/> Refresh</button></div><div className="module-stats"><span>Virtual devices <b>{graph.nodes.length}</b></span><span>Relationships <b>{graph.edges.length}</b></span><span>Online devices <b>{devices.filter(d => d.status === 'online').length}</b></span></div><p className="module-copy">This domain workspace is currently a connected exploration surface, not yet a calibrated domain-specific digital twin. Specialized physics, constraints and workflows are planned for its next implementation stage.</p></section>{feedback}</>;
}
