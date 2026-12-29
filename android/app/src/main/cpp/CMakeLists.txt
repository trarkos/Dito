cmake_minimum_required(VERSION 3.22)
project(dito LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE OFF CACHE BOOL "" FORCE)

option(DITO_DESKTOP "Motor do app de Windows" OFF)
if(ANDROID OR DITO_DESKTOP)
  # Uma versão do cálculo por tipo de processador; a melhor é escolhida ao abrir.
  set(BUILD_SHARED_LIBS ON CACHE BOOL "" FORCE)
  set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
  set(GGML_BACKEND_DL ON CACHE BOOL "" FORCE)
  set(GGML_CPU_ALL_VARIANTS ON CACHE BOOL "" FORCE)
endif()

include(FetchContent)
FetchContent_Declare(llama
  GIT_REPOSITORY https://github.com/ggml-org/llama.cpp.git
  GIT_TAG b13801
  GIT_SHALLOW ON)
FetchContent_MakeAvailable(llama)

if(ANDROID)
  add_library(dito SHARED engine.cpp jni.cpp)
  target_link_libraries(dito PRIVATE llama ggml)
else()
  add_executable(dito-cli engine.cpp cli.cpp)
  target_link_libraries(dito-cli PRIVATE llama ggml)
  find_package(Threads REQUIRED)
  add_executable(dito-motor engine.cpp motor.cpp)
  target_link_libraries(dito-motor PRIVATE llama ggml Threads::Threads)
  if(MSVC)
    target_compile_options(dito-motor PRIVATE /utf-8)
    target_compile_options(dito-cli PRIVATE /utf-8)
  endif()
endif()
