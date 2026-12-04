import { useState, type FormEvent } from "react";
import { DevicePairing } from "./DevicePairing";
import type { BluetoothPeripheral } from "../services/bluetooth/deviceConnection";

const steps = [
  "Vincular ESP32",
  "Red Wi-Fi",
  "Acceso a Supabase",
  "KEY de identificación",
  "Crear tu cuenta",
];

const networks = [
  { name: "Casa_Invernadero", signal: "Señal buena" },
  { name: "Casa_Invitados", signal: "Media" },
  { name: "Oficina_2.4G", signal: "Débil" },
];

function QRCodePreview() {
  return (
    <div className="qr-preview" aria-label="Vista previa de código QR">
      <svg viewBox="0 0 21 21" role="img" aria-hidden="true">
        <rect width="21" height="21" fill="white" />
        <path
          fill="#10251d"
          d="M1 1h7v7H1zm2 2v3h3V3zm10-2h7v7h-7zm2 2v3h3V3zM1 13h7v7H1zm2 2v3h3v-3zm8-4h2v2h-2zm3 0h2v2h-2zm3 0h2v2h-2zm-6 3h2v2h-2zm3 0h2v2h-2zm3 0h2v2h-2zm-6 3h2v2h-2zm4 0h2v2h-2zm3 0h2v2h-2z"
        />
      </svg>
    </div>
  );
}

type OnboardingProps = {
  onComplete: () => void;
};

export function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [linkedDevice, setLinkedDevice] = useState<BluetoothPeripheral | null>(null);
  const [selectedNetwork, setSelectedNetwork] = useState(networks[0].name);
  const [password, setPassword] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [serviceKey, setServiceKey] = useState("");
  const [allowWrites, setAllowWrites] = useState(true);
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  function nextStep() {
    setStep((current) => Math.min(current + 1, steps.length - 1));
  }

  function previousStep() {
    setStep((current) => Math.max(current - 1, 0));
  }

  async function copyKey() {
    try {
      await navigator.clipboard.writeText("AIR-7F3K-92QX-ALP1");
      setCopied(true);
      setCopyError("");
    } catch {
      setCopyError("No se pudo copiar. Selecciona la KEY para copiarla manualmente.");
      setCopied(false);
    }
  }

  function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onComplete();
  }

  return (
    <main className="onboarding-shell">
      <aside className="onboarding-sidebar" aria-label="Progreso de configuración">
        <div className="onboarding-brand">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span>Airlytics</span>
        </div>

        <div className="orb orb-peach" aria-hidden="true" />
        <div className="orb orb-green" aria-hidden="true" />
        <div className="orb orb-blue" aria-hidden="true" />

        <div className="onboarding-progress">
          <p>Primer dispositivo · Paso {step + 1} de 5</p>
          <ol>
            {steps.map((label, index) => {
              const isComplete = index < step;
              const isCurrent = index === step;
              return (
                <li
                  className={`${isComplete ? "is-complete" : ""} ${isCurrent ? "is-current" : ""}`}
                  key={label}
                  aria-current={isCurrent ? "step" : undefined}
                >
                  <span className="step-number">{isComplete ? "✓" : index + 1}</span>
                  <span>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>

      <section className="onboarding-content">
        <div className="onboarding-panel">
          {step === 0 && (
            <>
              <span className="eyebrow">01 / Dispositivo</span>
              <h1>Vincula tu ESP32</h1>
              <p className="step-description">
                Enciende tu ESP32, mantenlo cerca y pulsa BOOT durante 3 segundos para activar Bluetooth.
              </p>
              <DevicePairing
                onConnected={(device) => {
                  setLinkedDevice(device);
                  nextStep();
                }}
              />
            </>
          )}

          {step === 1 && (
            <>
              <span className="eyebrow">02 / Conectividad</span>
              <h1>Configura su red Wi-Fi</h1>
              <p className="step-description">
                El ESP32 guardará esta red para conectarse solo. Usa una red de 2,4 GHz.
              </p>
              {linkedDevice && (
                <p className="connected-device-note">
                  ESP32 conectado · {linkedDevice.name || "Dispositivo sin nombre"}
                </p>
              )}
              <div className="network-list" role="radiogroup" aria-label="Redes Wi-Fi disponibles">
                {networks.map((network) => (
                  <button
                    aria-checked={selectedNetwork === network.name}
                    className={`network-option ${selectedNetwork === network.name ? "selected" : ""}`}
                    key={network.name}
                    onClick={() => setSelectedNetwork(network.name)}
                    role="radio"
                    type="button"
                  >
                    <span className="wifi-glyph" aria-hidden="true">⌁</span>
                    <strong>{network.name}</strong>
                    <span className="network-signal"><span className="lock-glyph" aria-hidden="true">▣</span>{network.signal}</span>
                  </button>
                ))}
              </div>
              <label className="field-label">
                Contraseña de {selectedNetwork}
                <input
                  autoComplete="new-password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Introduce la contraseña de la red"
                  type="password"
                  value={password}
                />
              </label>
              <div className="button-row">
                <button className="secondary-button" onClick={previousStep} type="button">Volver</button>
                <button className="primary-button" onClick={nextStep} type="button">Probar conexión y continuar <span aria-hidden="true">→</span></button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <span className="eyebrow">03 / Almacenamiento</span>
              <h1>Dale acceso a tu Supabase</h1>
              <p className="step-description">
                Tus lecturas se guardarán en tu propio proyecto. La clave viaja cifrada solo hacia el ESP32.
              </p>
              <label className="field-label">
                URL del proyecto
                <input
                  autoComplete="url"
                  onChange={(event) => setProjectUrl(event.target.value)}
                  placeholder="https://tu-proyecto.supabase.co"
                  type="url"
                  value={projectUrl}
                />
              </label>
              <label className="field-label">
                KEY de acceso (service role)
                <input
                  autoComplete="off"
                  onChange={(event) => setServiceKey(event.target.value)}
                  placeholder="Pega aquí tu clave de acceso"
                  type="password"
                  value={serviceKey}
                />
              </label>
              <label className="permission-note">
                <input checked={allowWrites} onChange={(event) => setAllowWrites(event.target.checked)} type="checkbox" />
                <span>Permitir que el ESP32 escriba lecturas en la tabla <strong>readings</strong></span>
              </label>
              <div className="button-row">
                <button className="secondary-button" onClick={previousStep} type="button">Volver</button>
                <button className="primary-button" onClick={nextStep} type="button">Dar acceso al ESP32 <span aria-hidden="true">→</span></button>
              </div>
              <p className="security-note"><span aria-hidden="true">◇</span> Tus credenciales se guardan de forma segura en el dispositivo.</p>
            </>
          )}

          {step === 3 && (
            <>
              <span className="eyebrow">04 / Identificación</span>
              <h1>Tu ESP32 generó su KEY</h1>
              <p className="step-description">
                Esta KEY lo identifica en Supabase. Con ella controlarás el equipo desde Airlytics.
              </p>
              <div className="device-key">AIR-7F3K-92QX-ALP1</div>
              <div className="key-actions">
                <button className="secondary-button" onClick={copyKey} type="button">
                  {copied ? "Copiada ✓" : "Copiar KEY"}
                </button>
                <button className="secondary-button" onClick={() => setShowQr((value) => !value)} type="button">
                  {showQr ? "Ocultar QR" : "Mostrar QR"}
                </button>
              </div>
              {showQr && <QRCodePreview />}
              {copyError && <p className="form-error" role="alert">{copyError}</p>}
              <ul className="connection-checks">
                <li>ESP32 vinculado</li>
                <li>Wi-Fi configurado</li>
                <li>Acceso a Supabase listo</li>
              </ul>
              <div className="button-row">
                <button className="secondary-button" onClick={previousStep} type="button">Volver</button>
                <button className="primary-button" onClick={nextStep} type="button">Continuar <span aria-hidden="true">→</span></button>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <span className="eyebrow">05 / Tu cuenta</span>
              <h1>Crea tu cuenta</h1>
              <p className="step-description">
                Tu dispositivo ya está listo. Crea tu cuenta para empezar a explorar tus lecturas.
              </p>
              <div className="device-badge"><span aria-hidden="true">●</span> ESP32 <i>·</i> KEY AIR-7F3K-92QX-ALP1</div>
              <form className="account-form" onSubmit={submitAccount}>
                <label className="field-label">
                  Nombre
                  <input autoComplete="name" name="name" placeholder="Tu nombre" required />
                </label>
                <label className="field-label">
                  Correo
                  <input autoComplete="email" name="email" placeholder="tu@correo.com" required type="email" />
                </label>
                <label className="field-label">
                  Contraseña
                  <input autoComplete="new-password" minLength={8} name="password" placeholder="Mínimo 8 caracteres" required type="password" />
                </label>
                <div className="button-row">
                  <button className="secondary-button" onClick={previousStep} type="button">Volver</button>
                  <button className="primary-button" type="submit">Crear cuenta y entrar <span aria-hidden="true">→</span></button>
                </div>
              </form>
              <p className="privacy-note">Al continuar, tus datos y lecturas permanecerán bajo tu control.</p>
            </>
          )}
        </div>
        <footer className="onboarding-footer">
          <span>Configuración segura</span>
          <span>Airlytics · Tu espacio, tus datos</span>
        </footer>
      </section>
    </main>
  );
}
