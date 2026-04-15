import React, { createContext, useState, useEffect, useRef, useMemo } from 'react';
import { countRender } from '../data/renderCounter.js';
import {
  generateEndpoints, generateEvents, generateLatencyBuckets,
  generateAlerts, applyTickUpdate, NUM_TICKS,
} from '../data/corpus.js';

export const EndpointsContext = createContext(null);
export const AlertsContext = createContext(null);
export const StaticMetricsContext = createContext(null);
export const SystemContext = createContext(null);

export default function MetricsProvider({ children, onTick }) {
  countRender('MetricsProvider');

  const [endpoints, setEndpoints] = useState(() => generateEndpoints());
  const [events] = useState(() => generateEvents());
  const [latencyBuckets] = useState(() => generateLatencyBuckets());
  const [alerts, setAlerts] = useState(() => generateAlerts());
  const [tick, setTick] = useState(0);
  
  // 1. Completely remove 'connected' from useState. Calculate it on the fly!
  const connected = tick % 2 === 0;

  const endpointsRef = useRef(endpoints);
  const alertsRef = useRef(alerts);
  const onTickRef = useRef(onTick);
  const tickRef = useRef(tick); // 2. Keep track of the current tick for the interval

  endpointsRef.current = endpoints;
  alertsRef.current = alerts;
  onTickRef.current = onTick;
  tickRef.current = tick;

  useEffect(() => {
    const timer = setInterval(() => {
      // 3. Move the logic OUTSIDE of a state setter function
      const next = tickRef.current + 1;
      if (next > NUM_TICKS) {
          clearInterval(timer);
          return;
      }

      const result = applyTickUpdate(next, endpointsRef.current, events, alertsRef.current);
      
      // 4. Because these are called sequentially, React will automatically batch 
      // them into a SINGLE render cycle instead of two!
      if (result.changed) {
        setEndpoints(result.endpoints);
        setAlerts(result.alerts);
      }
      setTick(next); 
      
      if (onTickRef.current) onTickRef.current(next);
    }, 10);
    
    return () => clearInterval(timer);
  }, [events]);

  const staticValue = useMemo(() => ({ events, latencyBuckets }), [events, latencyBuckets]);
  const systemValue = useMemo(() => ({ tick, connected }), [tick, connected]);

  return (
    <SystemContext.Provider value={systemValue}>
      <StaticMetricsContext.Provider value={staticValue}>
        <EndpointsContext.Provider value={endpoints}>
          <AlertsContext.Provider value={alerts}>
            {children}
          </AlertsContext.Provider>
        </EndpointsContext.Provider>
      </StaticMetricsContext.Provider>
    </SystemContext.Provider>
  );
}