import FallingPetals from "./FallingPetals";

export default function AuthBackground() {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -start-24 -top-24 h-96 w-96 rounded-full bg-blush blur-3xl" />
        <div className="absolute -end-24 bottom-0 h-80 w-80 rounded-full bg-blush/70 blur-3xl" />
      </div>
      <FallingPetals />
    </>
  );
}