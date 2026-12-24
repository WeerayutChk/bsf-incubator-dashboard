import { getWifiBars } from '../lib/theme';

interface WifiBarsProps {
  rssi: number;
  online: boolean;
  showLabel?: boolean;
}

const BAR_HEIGHTS = [6, 10, 14, 18];

export function WifiBars({ rssi, online, showLabel = false }: WifiBarsProps) {
  const { activeBars, color, label } = getWifiBars(rssi, online);

  return (
    <div
      className="inline-flex items-center gap-2"
      title={online ? `Wi-Fi: ${rssi} dBm (${label})` : 'Wi-Fi: Offline'}
      aria-label={online ? `Wi-Fi signal ${rssi} dBm, ${label}` : 'Wi-Fi offline'}
    >
      <div className="flex h-[18px] items-end gap-[2px]">
        {BAR_HEIGHTS.map((h, i) => (
          <span
            key={h}
            style={{
              height: `${h}px`,
              backgroundColor: i < activeBars ? color : '#334155',
            }}
            className="w-[5px] rounded-[2px] transition-colors duration-300"
          />
        ))}
      </div>
      {showLabel && (
        <span className="font-mono text-xs font-medium text-[#CBD5E1] tabular-nums">
          {online && rssi !== 0 ? `${rssi} dBm` : 'Offline'}
        </span>
      )}
    </div>
  );
}
