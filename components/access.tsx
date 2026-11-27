"use client";
import {createContext,useContext} from 'react';
export const Access=createContext<(k:string)=>boolean>(()=>false);
export const useAccess=()=>useContext(Access);
