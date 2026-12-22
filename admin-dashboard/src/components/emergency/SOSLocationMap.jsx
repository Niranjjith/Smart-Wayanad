import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  CircleMarker,
  LayersControl,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip as MapTooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import {
  Fullscreen,
  FullscreenExit,
  Layers,
} from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import "leaflet/dist/leaflet.css";

const WAYANAD_CENTER = [11.6854, 76.132];
const PRIORITY_COLOR = {
  critical: "#991b1b",
  high: "#dc2626",
  medium: "#f59e0b",
  low: "#16a34a",
};
const CATEGORY_GLYPH = {
  landslide: "▲",
  flood: "≈",
  flooding: "≈",
  medical: "+",
  medical_emergency: "+",
  road_accident: "!",
  accident: "!",
  road_blockage: "⊘",
  fire: "♨",
  wildlife: "◆",
  wildlife_encounter: "◆",
  missing_person: "?",
};

function incidentPosition(incident) {
  const coordinates = incident?.location?.coordinates;
  if (
    !Array.isArray(coordinates) ||
    coordinates.length !== 2 ||
    !coordinates.every(Number.isFinite) ||
    coordinates[0] < -180 ||
    coordinates[0] > 180 ||
    coordinates[1] < -90 ||
    coordinates[1] > 90
  ) {
    return null;
  }
  return [coordinates[1], coordinates[0]];
}

function iconForIncident(incident, selected = false) {
  const color = PRIORITY_COLOR[incident.priority] || "#64748b";
  const glyph = CATEGORY_GLYPH[incident.alertType] || "!";
  return L.divIcon({
    className: `sos-leaflet-marker${selected ? " is-selected" : ""}`,
    html: `<span style="--marker-color:${color}"><b>${glyph}</b></span>`,
    iconSize: selected ? [42, 42] : [36, 36],
    iconAnchor: selected ? [21, 21] : [18, 18],
    popupAnchor: [0, -18],
  });
}

function iconForFacility(type) {
  const letter = type === "hospital" || type === "clinic"
    ? "+"
    : type === "police_station"
      ? "P"
      : type === "fire_station" || type === "rescue_station"
        ? "F"
        : "R";
  return L.divIcon({
    className: "sos-facility-marker",
    html: `<span aria-hidden="true">${letter}</span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function clusterIcon(count, color) {
  return L.divIcon({
    className: "sos-cluster-marker",
    html: `<span style="--cluster-color:${color}">${count}</span>`,
    iconSize: [42, 42],
    iconAnchor: [21, 21],
  });
}

function FitAllControl({ positions }) {
  const map = useMap();
  const positionsRef = useRef(positions);
  useEffect(() => {
    positionsRef.current = positions;
  }, [positions]);
  useEffect(() => {
    const control = L.control({ position: "bottomleft" });
    control.onAdd = () => {
      const button = L.DomUtil.create("button", "sos-map-fit");
      button.type = "button";
      button.title = "Fit all mapped SOS requests";
      button.setAttribute("aria-label", button.title);
      button.textContent = "◎";
      L.DomEvent.disableClickPropagation(button);
      L.DomEvent.on(button, "click", () => {
        const currentPositions = positionsRef.current;
        if (currentPositions.length === 1) {
          map.setView(currentPositions[0], Math.max(map.getZoom(), 12));
        } else if (currentPositions.length > 1) {
          map.fitBounds(currentPositions, { padding: [32, 32], maxZoom: 13 });
        }
      });
      return button;
    };
    control.addTo(map);
    return () => control.remove();
  }, [map]);

  return null;
}

function FocusSelected({ selectedPosition, selectedId }) {
  const map = useMap();
  useEffect(() => {
    if (selectedPosition && selectedId) {
      map.flyTo(selectedPosition, Math.max(map.getZoom(), 13), { duration: 0.45 });
    }
  }, [map, selectedId, selectedPosition]);
  return null;
}

function IncidentMarkers({ incidents, selectedId, onSelect }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),
    moveend: () => setZoom(map.getZoom()),
  });

  const visible = useMemo(
    () => incidents
      .map((incident) => ({ incident, position: incidentPosition(incident) }))
      .filter((entry) => entry.position),
    [incidents],
  );

  const groups = useMemo(() => {
    const size = zoom >= 14 ? 46 : zoom >= 12 ? 58 : 72;
    const grouped = new Map();
    visible.forEach((entry) => {
      if (String(entry.incident._id) === String(selectedId)) return;
      const point = map.project(entry.position, zoom);
      const key = `${Math.floor(point.x / size)}:${Math.floor(point.y / size)}`;
      const group = grouped.get(key) || [];
      group.push(entry);
      grouped.set(key, group);
    });
    return Array.from(grouped.values());
  }, [map, selectedId, visible, zoom]);

  const selected = visible.find((entry) => String(entry.incident._id) === String(selectedId));

  return (
    <>
      {groups.map((group) => {
        if (group.length === 1) {
          const { incident, position } = group[0];
          return (
            <Marker
              key={incident._id}
              position={position}
              icon={iconForIncident(incident)}
              title={`${incident.alertType || "Emergency"} · ${incident.priority || "unknown"} priority`}
              eventHandlers={{ click: () => onSelect(incident._id) }}
            >
              <Popup>
                <strong>{incident.alertType || "Emergency"}</strong>
                <br />
                {incident.locationLabel || "Reported location"}
                <br />
                {incident.priority || "Unknown"} priority
              </Popup>
            </Marker>
          );
        }
        const positions = group.map((entry) => entry.position);
        const center = [
          positions.reduce((sum, point) => sum + point[0], 0) / positions.length,
          positions.reduce((sum, point) => sum + point[1], 0) / positions.length,
        ];
        const priority = ["critical", "high", "medium", "low"].find((value) =>
          group.some((entry) => entry.incident.priority === value),
        ) || "medium";
        return (
          <Marker
            key={`cluster-${group.map((entry) => entry.incident._id).join("-")}`}
            position={center}
            icon={clusterIcon(group.length, PRIORITY_COLOR[priority])}
            title={`${group.length} emergency locations`}
            eventHandlers={{
              click: () => map.fitBounds(positions, { padding: [28, 28], maxZoom: 15 }),
            }}
          >
            <Popup>{group.length} SOS requests in this area. Zoom in to inspect them.</Popup>
          </Marker>
        );
      })}
      {selected && (
        <Marker
          position={selected.position}
          icon={iconForIncident(selected.incident, true)}
          title="Selected SOS request"
          eventHandlers={{ click: () => onSelect(selected.incident._id) }}
        >
          <Popup>
            <strong>Selected: {selected.incident.alertType || "Emergency"}</strong>
            <br />
            {selected.incident.locationLabel || "Reported location"}
          </Popup>
        </Marker>
      )}
    </>
  );
}

function MapResize({ fullscreen }) {
  const map = useMap();
  useEffect(() => {
    const timer = window.setTimeout(() => map.invalidateSize(), fullscreen ? 260 : 100);
    return () => window.clearTimeout(timer);
  }, [fullscreen, map]);
  return null;
}

export default function SOSLocationMap({
  incidents = [],
  facilities = [],
  teams = [],
  selectedId,
  onSelect,
}) {
  const mapFrame = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);
  const positions = useMemo(
    () => incidents.map(incidentPosition).filter(Boolean),
    [incidents],
  );
  const selectedIncident = incidents.find((incident) => String(incident._id) === String(selectedId));
  const selectedPosition = useMemo(() => incidentPosition(selectedIncident), [selectedIncident]);

  useEffect(() => {
    const handleFullscreen = () => setFullscreen(document.fullscreenElement === mapFrame.current);
    document.addEventListener("fullscreenchange", handleFullscreen);
    return () => document.removeEventListener("fullscreenchange", handleFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    if (!mapFrame.current) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await mapFrame.current.requestFullscreen();
    } catch (error) {
      console.error("Could not toggle SOS map fullscreen:", error);
    }
  };

  const validFacilities = facilities.filter(
    (facility) =>
      Number.isFinite(facility.latitude) &&
      Number.isFinite(facility.longitude) &&
      facility.latitude >= -90 &&
      facility.latitude <= 90 &&
      facility.longitude >= -180 &&
      facility.longitude <= 180,
  );

  const validTeams = teams.filter((team) => {
    const coordinates = team.lastKnownLocation?.coordinates;
    return team.locationTrackingAuthorized &&
      Array.isArray(coordinates) &&
      coordinates.length === 2 &&
      coordinates.every(Number.isFinite);
  });

  return (
    <div
      ref={mapFrame}
      className={`sos-map-frame${fullscreen ? " is-fullscreen" : ""}`}
      id="sos-map-panel"
    >
      <MapContainer
        center={WAYANAD_CENTER}
        zoom={10}
        minZoom={8}
        maxZoom={18}
        scrollWheelZoom
        zoomControl={false}
        keyboard
        className="sos-leaflet-map"
        aria-label="Interactive emergency map centered on Wayanad"
      >
        <ZoomControl position="bottomright" />
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Street map">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              maxZoom={19}
            />
          </LayersControl.BaseLayer>
          <LayersControl.BaseLayer name="Terrain">
            <TileLayer
              attribution='Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Map style &copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
              url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
              maxZoom={17}
            />
          </LayersControl.BaseLayer>
        </LayersControl>
        <IncidentMarkers incidents={incidents} selectedId={selectedId} onSelect={onSelect} />
        {validFacilities.map((facility) => (
          <Marker
            key={`facility-${facility._id}`}
            position={[facility.latitude, facility.longitude]}
            icon={iconForFacility(facility.type)}
            title={`${facility.name} · verified ${facility.type.replaceAll("_", " ")}`}
          >
            <MapTooltip>{facility.name} · {facility.type.replaceAll("_", " ")}</MapTooltip>
            <Popup>
              <strong>{facility.name}</strong>
              <br />
              {facility.type.replaceAll("_", " ")}
              {facility.address ? <><br />{facility.address}</> : null}
              {facility.contact ? <><br />{facility.contact}</> : null}
              <br />
              Verified civic location
            </Popup>
          </Marker>
        ))}
        {validTeams.map((team) => (
          <CircleMarker
            key={`team-${team._id}`}
            center={[team.lastKnownLocation.coordinates[1], team.lastKnownLocation.coordinates[0]]}
            radius={8}
            pathOptions={{ color: "#0284c7", fillColor: "#38bdf8", fillOpacity: 0.9 }}
          >
            <Popup>
              <strong>{team.name}</strong>
              <br />
              Authorized team location
              {team.locationUpdatedAt ? <><br />Updated {new Date(team.locationUpdatedAt).toLocaleString()}</> : null}
            </Popup>
          </CircleMarker>
        ))}
        {positions.length === 0 && (
          <CircleMarker center={WAYANAD_CENTER} radius={0} pathOptions={{ opacity: 0, fillOpacity: 0 }}>
            <Popup>No SOS reports currently have valid GPS coordinates.</Popup>
          </CircleMarker>
        )}
        <FitAllControl positions={positions} />
        <FocusSelected selectedPosition={selectedPosition} selectedId={selectedId} />
        <MapResize fullscreen={fullscreen} />
      </MapContainer>
      <div className="sos-map-toolbar">
        <Tooltip title={fullscreen ? "Exit fullscreen map" : "Expand map"}>
          <IconButton aria-label={fullscreen ? "Exit fullscreen map" : "Expand map"} onClick={toggleFullscreen}>
            {fullscreen ? <FullscreenExit /> : <Fullscreen />}
          </IconButton>
        </Tooltip>
      </div>
      <div className="sos-map-legend" aria-label="Map legend">
        <span><i className="sos-map-legend__incident" /> SOS</span>
        <span><i className="sos-map-legend__facility">+</i> Verified services</span>
        {validTeams.length > 0 && <span><i className="sos-map-legend__team" /> Authorized teams</span>}
        <span><Layers fontSize="inherit" /> Select layers</span>
      </div>
    </div>
  );
}