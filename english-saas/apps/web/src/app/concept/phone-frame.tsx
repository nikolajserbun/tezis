export function PhoneFrame({ children, tone }: { children: React.ReactNode; tone: "motion" | "play" }) {
  return (
    <div className={`phone phone--${tone}`}>
      <div className="phone-screen">
        <div className="phone-status">
          <span>9:41</span>
          <span className="phone-status-icons">▮▮▮ ▰</span>
        </div>
        {children}
      </div>
    </div>
  );
}
