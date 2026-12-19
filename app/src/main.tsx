import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { LifeStage, PetSpecies, type Pet } from "../../src/index";
import { activities, visit, type Activity, type Command } from "./controller";
import { HabitatStore } from "./storage";
import { species, sprite } from "./sprites";
import "./style.css";

const store = new HabitatStore();
const care: Activity[] = ["Feed", "Groom", "Play", "Rest"];
const activityMotion: Record<Activity, string> = {
  Feed: "feed",
  Groom: "groom",
  Play: "play",
  Rest: "sleep",
  Fetch: "play",
  Puzzle: "groom",
  Nap: "sleep",
  Training: "play",
};
const title = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function Portrait({
  animal,
  stage,
  motion,
}: {
  animal: PetSpecies;
  stage: LifeStage;
  motion: string;
}) {
  const src = sprite(animal, stage);
  const [failed, setFailed] = useState("");
  const label = title(animal) + " · " + title(stage);
  return src && src !== failed ? (
    <img
      className={"portrait " + motion}
      src={src}
      alt={label}
      onError={() => setFailed(src)}
    />
  ) : (
    <span className="sprite-fallback">{label}</span>
  );
}

function App() {
  const [pet, setPet] = useState<Pet | null>();
  const [animal, choose] = useState(PetSpecies.Cat);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [motion, setMotion] = useState("");
  const lastPet = useRef<Pet | null>(null);
  const queue = useRef<Promise<void> | null>(null);
  const timeout = useRef<number>(0);

  const update = useCallback(async (command?: Command) => {
    if (!command && queue.current) return;
    setPending(true);
    const run = async () => {
      if (command) setNotice("");
      try {
        const next = await visit(store, command);
        const previous = lastPet.current;
        lastPet.current = next;
        setPet(next);
        setError("");
        if (next) {
          const grew = previous && previous.lifeStage !== next.lifeStage;
          const newBadge = next.achievements.find(
            (a) => previous && !previous.achievements.includes(a),
          );
          const action =
            command && "activity" in command ? command.activity : undefined;
          if (grew || newBadge || action || command) {
            setNotice(
              grew
                ? next.name + " reached the " + next.lifeStage + " stage."
                : newBadge
                  ? "New keepsake · " + newBadge.replaceAll("_", " ")
                  : action
                    ? action + " saved."
                    : "Welcome home, " + next.name + ".",
            );
            setMotion(grew ? "grow" : action ? activityMotion[action] : "idle");
            window.clearTimeout(timeout.current);
            timeout.current = window.setTimeout(() => setMotion(""), 850);
          }
        }
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "The save could not be opened.",
        );
      }
    };
    const operation = (queue.current ?? Promise.resolve()).then(run);
    queue.current = operation;
    await operation;
    if (queue.current === operation) {
      queue.current = null;
      setPending(false);
    }
  }, []);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") void update();
    };
    void update();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
      window.clearTimeout(timeout.current);
    };
  }, [update]);

  const shown = pet?.species ?? animal;
  const stage = pet?.lifeStage ?? LifeStage.Adult;
  return (
    <main>
      <header>
        <img src={import.meta.env.BASE_URL + "icon-192.png"} alt="" />
        <strong>Urban Gigaquark</strong>
      </header>
      <div className="layout">
        <section className="habitat" aria-label="Pet habitat">
          <div className="scene-label">
            <i />
            {pet ? "Home meadow" : "Species preview"}
          </div>
          {pet !== undefined && (
            <div className="subject">
              <Portrait
                animal={shown}
                stage={stage}
                motion={motion || (pet?.isSleeping ? "sleep" : "idle")}
              />
            </div>
          )}
          {pet !== undefined && (
            <div className="placard">
              <span>{title(shown)}</span>
              <small>{title(stage)}</small>
            </div>
          )}
        </section>
        <section className="panel">
          {error && (
            <div role="alert">
              <p>{error}</p>
              <button disabled={pending} onClick={() => void update()}>
                Retry save access
              </button>
            </div>
          )}
          {pet === undefined ? (
            !error && <p role="status">Opening your habitat…</p>
          ) : pet ? (
            <>
              <p className="eyebrow">Your companion</p>
              <h1>{pet.name}</h1>
              <p className="description">
                {title(pet.personality ?? "gentle")} {pet.species} ·{" "}
                {pet.isSleeping ? "Sleeping" : title(pet.mood)}
              </p>
              <dl className="stats">
                {Object.entries({
                  Happiness: pet.happiness,
                  Fullness: pet.hunger,
                  Energy: pet.energy,
                  Cleanliness: pet.cleanliness,
                }).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{Math.round(value)}</dd>
                  </div>
                ))}
              </dl>
              <h2>Care</h2>
              <div className="actions">
                {care.map((a) => (
                  <button
                    key={a}
                    disabled={pending}
                    onClick={() =>
                      void update(
                        a === "Rest"
                          ? { activity: a, sleeping: !pet.isSleeping }
                          : { activity: a },
                      )
                    }
                  >
                    {a === "Rest" && pet.isSleeping ? "Wake" : a}
                  </button>
                ))}
              </div>
              <h2>Activities</h2>
              <div className="actions">
                {(Object.keys(activities) as (keyof typeof activities)[])
                  .filter((a) => !care.includes(a))
                  .map((a) => (
                    <button
                      key={a}
                      disabled={pending}
                      onClick={() => void update({ activity: a })}
                    >
                      {a}
                    </button>
                  ))}
              </div>
              <p className="notice" role="status">
                {notice}
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">Adoption</p>
              <h1>
                Meet your <br />
                companion.
              </h1>
              <p className="description">
                Choose a species and give your new friend a name.
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void update({ adopt: { name, species: animal } });
                }}
              >
                <fieldset>
                  <legend>Species</legend>
                  <div className="choices">
                    {species.map((s) => (
                      <label key={s}>
                        <input
                          type="radio"
                          name="species"
                          value={s}
                          checked={s === animal}
                          onChange={() => choose(s)}
                        />
                        <span>
                          <img alt="" src={sprite(s, LifeStage.Adult)} />
                          {title(s)}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="name">
                  Pet name
                  <input
                    autoComplete="off"
                    required
                    placeholder="e.g. Clover"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <button className="adopt" disabled={pending || !name.trim()}>
                  Adopt companion <span aria-hidden="true">→</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
