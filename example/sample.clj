(ns myapp.core
  (:require [clojure.string :as str]))

;; llnt rename to process-items
(defn do-stuff [items]
  (map inc items))

;;llnt add error handling
;; for nil input case
(defn parse [x]
  (Integer/parseInt x))

(defn helper [s]
  (str/upper-case s))

;; llnt extract this into a separate namespace
(defn send-email [to subject body]
  (println "Sending email to" to))

(defn -main [& args]
  (println "Hello"))
