$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class ExtraIcon {
  delegate bool Visit(IntPtr module, IntPtr type, IntPtr name, ushort lang, IntPtr data);
  delegate bool Group(IntPtr module, IntPtr type, IntPtr name, IntPtr data);
  [DllImport("kernel32",CharSet=CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string f,IntPtr h,uint flags);
  [DllImport("kernel32")] static extern bool FreeLibrary(IntPtr m);
  [DllImport("kernel32",CharSet=CharSet.Unicode)] static extern bool EnumResourceNames(IntPtr m,IntPtr t,Group g,IntPtr d);
  [DllImport("kernel32",CharSet=CharSet.Unicode)] static extern bool EnumResourceLanguages(IntPtr m,IntPtr t,IntPtr n,Visit v,IntPtr d);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr BeginUpdateResource(string file,bool clear);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool UpdateResource(IntPtr h,IntPtr t,IntPtr n,ushort l,byte[] data,int len);
  [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool EndUpdateResource(IntPtr h,bool discard);
  public static void Apply(string exe,string ico) {
    var groups=new List<Tuple<IntPtr,ushort>>();
    var m=LoadLibraryEx(exe,IntPtr.Zero,2);
    EnumResourceNames(m,(IntPtr)14,(a,t,n,z)=>{
      if(n.ToInt64()>65535) return true;
      return EnumResourceLanguages(a,t,n,(b,c,d,l,e)=>{groups.Add(Tuple.Create(d,l));return true;},IntPtr.Zero);
    },IntPtr.Zero);
    FreeLibrary(m);
    if(groups.Count==0) throw new Exception("Missing Electron icon group");
    var bytes=File.ReadAllBytes(ico);
    int count=BitConverter.ToUInt16(bytes,4);
    var group=new byte[6+14*count];
    Array.Copy(bytes,group,6);
    var h=BeginUpdateResource(exe,false);
    if(h==IntPtr.Zero) throw new Win32Exception();
    try {
      foreach(var g in groups) {
        for(int i=0;i<count;i++){
          int pos=6+16*i;
          byte[] img=new byte[BitConverter.ToInt32(bytes,pos+8)];
          Array.Copy(bytes,BitConverter.ToInt32(bytes,pos+12),img,0,img.Length);
          Array.Copy(bytes,pos,group,6+14*i,12);
          group[18+14*i]=(byte)(i+1);
          if(!UpdateResource(h,(IntPtr)3,(IntPtr)(i+1),g.Item2,img,img.Length)) throw new Win32Exception();
        }
        if(!UpdateResource(h,(IntPtr)14,g.Item1,g.Item2,group,group.Length)) throw new Win32Exception();
      }
    } catch {EndUpdateResource(h,true); throw;}
    if(!EndUpdateResource(h,false)) throw new Win32Exception();
  }
}
"@
[ExtraIcon]::Apply((Join-Path $PWD "Extra Mod.exe"), (Join-Path $PWD "resources\assets\icon.ico"))
