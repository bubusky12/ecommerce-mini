import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Zap } from 'lucide-react';

interface FlashSaleCountdownProps {
  endDate: string;
  onExpire?: () => void;
}

const FlashSaleCountdown = ({ endDate, onExpire }: FlashSaleCountdownProps) => {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    expired: false
  });

  useEffect(() => {
    const calculateTimeLeft = () => {
      const end = new Date(endDate).getTime();
      const now = new Date().getTime();
      const difference = end - now;

      if (difference <= 0) {
        setTimeLeft({
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          expired: true
        });
        if (onExpire) onExpire();
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({
        days,
        hours,
        minutes,
        seconds,
        expired: false
      });
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(interval);
  }, [endDate, onExpire]);

  if (timeLeft.expired) {
    return null;
  }

  return (
    <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2">
        <Zap className="w-4 h-4 animate-pulse" />
        <span className="text-sm font-semibold">FLASH SALE BERAKHIR DALAM</span>
      </div>
      
      <div className="flex items-center gap-2">
        {timeLeft.days > 0 && (
          <div className="bg-white/20 backdrop-blur-sm rounded px-2 py-1 min-w-[50px] text-center">
            <div className="text-xl font-bold">{timeLeft.days}</div>
            <div className="text-[10px] uppercase">Hari</div>
          </div>
        )}
        
        <div className="bg-white/20 backdrop-blur-sm rounded px-2 py-1 min-w-[50px] text-center">
          <div className="text-xl font-bold">{String(timeLeft.hours).padStart(2, '0')}</div>
          <div className="text-[10px] uppercase">Jam</div>
        </div>
        
        <div className="text-xl font-bold">:</div>
        
        <div className="bg-white/20 backdrop-blur-sm rounded px-2 py-1 min-w-[50px] text-center">
          <div className="text-xl font-bold">{String(timeLeft.minutes).padStart(2, '0')}</div>
          <div className="text-[10px] uppercase">Menit</div>
        </div>
        
        <div className="text-xl font-bold">:</div>
        
        <div className="bg-white/20 backdrop-blur-sm rounded px-2 py-1 min-w-[50px] text-center">
          <div className="text-xl font-bold">{String(timeLeft.seconds).padStart(2, '0')}</div>
          <div className="text-[10px] uppercase">Detik</div>
        </div>
      </div>
    </div>
  );
};

export default FlashSaleCountdown;
