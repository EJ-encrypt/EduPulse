"use client";

import {
  useEffect,
  useState,
} from "react";


import {
  login,
} from "@/services/auth.service";


import {
  saveToken,
} from "@/lib/auth";


export default function LoginPage() {

  
  const [mounted, setMounted] = useState(false);


  const [identifier, setIdentifier] =
    useState("");

  const [password, setPassword] =
    useState("");


  const [error, setError] =
    useState("");


    useEffect(() => {

  setMounted(true);

}, []);



  async function handleLogin(
    e: React.FormEvent,
  ) {

    e.preventDefault();


    try {

      const response =
        await login({
          identifier,
          password,
        });


      saveToken(
        response.accessToken,
      );


      console.log(response);


    } catch (error) {

      setError(
        "Invalid credentials",
      );

    }

  }


    if (!mounted) {

  return null;

}


  return (

    <main className="flex min-h-screen items-center justify-center">


      <form
        onSubmit={handleLogin}
        className="w-full max-w-md space-y-4 rounded-lg border p-6"
      >


        <h1 className="text-2xl font-bold">
          EduPulse Login
        </h1>



        <input
          className="w-full rounded border p-2"
          placeholder="Email"
          value={identifier}
          onChange={
            (e) =>
              setIdentifier(e.target.value)
          }
        />



        <input
          className="w-full rounded border p-2"
          placeholder="Password"
          type="password"
          value={password}
          onChange={
            (e) =>
              setPassword(e.target.value)
          }
        />



        {error && (
          <p className="text-red-500">
            {error}
          </p>
        )}



        <button
          className="w-full rounded bg-black p-2 text-white"
        >
          Login
        </button>


      </form>


    </main>

  );

}