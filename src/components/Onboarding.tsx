import { DevicePairing } from "./DevicePairing";
import type { BluetoothPeripheral } from "../services/bluetooth/deviceConnection";

type OnboardingProps = {
  onComplete: (device?: BluetoothPeripheral) => void;
};

export function Onboarding({ onComplete }: OnboardingProps) {
  return (
    <main className="onboarding-shell">
      <aside className="onboarding-sidebar" aria-label="Configuración inicial">
        <div className="onboarding-brand">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>Airlytics</span>
        </div>
        <div className="orb orb-peach" aria-hidden="true" />
        <div className="orb orb-green" aria-hidden="true" />
        <div className="orb orb-blue" aria-hidden="true" />
        <div className="onboarding-progress">
          <p>Primer dispositivo</p>
          <ol>
            <li className="is-current" aria-current="step">
              <span className="step-number">1</span>
              <span>Vincular por Bluetooth LE</span>
            </li>
          </ol>
        </div>
      </aside>

      <section className="onboarding-content">
        <div className="onboarding-panel">
          <span className="eyebrow">01 / BLUETOOTH LE</span>
          <h1>Vincula tu ESP32</h1>
          <p className="step-description">
            Enciende el dispositivo, mantenlo cerca y selecciónalo para empezar a leer sus mediciones.
          </p>
          <DevicePairing onConnected={onComplete} />
          <div className="button-row">
            <button className="secondary-button" onClick={() => onComplete()} type="button">
              Continuar sin conectar
            </button>
          </div>
        </div>
        <footer className="onboarding-footer">
          <span>Conexión directa · Bluetooth LE</span>
          <span>Airlytics</span>
        </footer>
      </section>
    </main>
  );
}
